import type { Pool, RowDataPacket } from "mysql2/promise";
import type { SavedCall, SavedTool, SavedTurn } from "./savedRun.ts";

const turnsSql = "SELECT * FROM agent_turns WHERE task_run_id = ? ORDER BY id";

const callsSql = `SELECT model_calls.* FROM model_calls
  JOIN agent_turns ON agent_turns.id = model_calls.agent_turn_id
  WHERE agent_turns.task_run_id = ? ORDER BY model_calls.id`;

const toolsSql = `SELECT tool_calls.* FROM tool_calls
  JOIN model_calls ON model_calls.id = tool_calls.model_call_id
  JOIN agent_turns ON agent_turns.id = model_calls.agent_turn_id
  WHERE agent_turns.task_run_id = ? ORDER BY tool_calls.id`;

export async function readTurns(pool: Pool, taskRunId: number): Promise<SavedTurn[]> {
  const [turns] = await pool.query<RowDataPacket[]>(turnsSql, [taskRunId]);
  const [calls] = await pool.query<RowDataPacket[]>(callsSql, [taskRunId]);
  const [tools] = await pool.query<RowDataPacket[]>(toolsSql, [taskRunId]);

  const callFrom = (row: RowDataPacket) => savedCall(row, tools.filter((tool) => tool.model_call_id === row.id).map(savedTool));
  return turns.map((row) => savedTurn(row, calls.filter((call) => call.agent_turn_id === row.id).map(callFrom)));
}

function savedTurn(row: RowDataPacket, calls: SavedCall[]): SavedTurn {
  return {
    loop: row.loop_number,
    agent: row.agent,
    model: row.model,
    instructions: row.instructions,
    handoff: Object.fromEntries(row.handoff),
    outcome: row.outcome,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    calls,
  };
}

function savedCall(row: RowDataPacket, tools: SavedTool[]): SavedCall {
  return {
    step: row.step_number,
    reply: row.reply,
    stopReason: row.stop_reason,
    inputTokens: row.input_tokens,
    cacheWriteTokens: row.cache_write_tokens,
    cacheReadTokens: row.cache_read_tokens,
    outputTokens: row.output_tokens,
    costInDollars: row.cost_in_dollars,
    durationMs: row.duration_ms,
    tools,
  };
}

function savedTool(row: RowDataPacket): SavedTool {
  return {
    position: row.position,
    tool: row.tool,
    input: row.input,
    output: row.output,
    failed: Boolean(row.failed),
    durationMs: row.duration_ms,
  };
}
