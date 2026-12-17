import type { Pool } from "mysql2/promise";
import type { Step } from "../agents/types.ts";
import { insert, inTransaction } from "./writeRows.ts";

export async function saveStep(pool: Pool, turnId: number, stepNumber: number, step: Step): Promise<void> {
  const { usage } = step;
  await inTransaction(pool, async (connection) => {
    const callId = await insert(connection, "model_calls", {
      agent_turn_id: turnId,
      step_number: stepNumber,
      reply: step.text,
      stop_reason: step.stopReason,
      input_tokens: usage.input_tokens,
      cache_write_tokens: usage.cache_creation_input_tokens ?? 0,
      cache_read_tokens: usage.cache_read_input_tokens ?? 0,
      output_tokens: usage.output_tokens,
      cost_in_dollars: step.costInDollars,
      duration_ms: step.durationMs,
    });

    for (const [index, call] of step.toolCalls.entries()) {
      await insert(connection, "tool_calls", {
        model_call_id: callId,
        position: index + 1,
        tool: call.name,
        input: JSON.stringify(call.input ?? null),
        output: call.output,
        failed: call.failed,
        duration_ms: call.durationMs,
      });
    }
  });
}
