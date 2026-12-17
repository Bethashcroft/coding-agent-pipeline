import { describeCost, describeDuration, describeTokens } from "../format.ts";
import type { CallJson, TurnJson } from "../types.ts";
import { ToolView } from "./ToolView.tsx";

export function TurnView({ turn }: { turn: TurnJson }) {
  return (
    <article className="turn">
      <h3>{turn.agent.charAt(0).toUpperCase() + turn.agent.slice(1)}</h3>
      <p className="meta">
        <code>{turn.model}</code> · {turn.outcome ?? "didn't finish"} · {describeDuration(turn.startedAt, turn.finishedAt)}
      </p>
      <details>
        <summary>Instructions</summary>
        <pre>{turn.instructions}</pre>
      </details>
      <details>
        <summary>What it was handed</summary>
        {Object.entries(turn.handoff).map(([title, text]) => (
          <div key={title}>
            <p className="label">{title}</p>
            <pre>{text}</pre>
          </div>
        ))}
      </details>
      {turn.calls.length === 0 ? <p>No calls to Claude were saved for this turn.</p> : <Calls calls={turn.calls} />}
    </article>
  );
}

function Calls({ calls }: { calls: CallJson[] }) {
  return (
    <ol className="calls">
      {calls.map((call) => (
        <li key={call.step}>
          <p className="meta">
            Call {call.step} · {describeTokens(tokensIn(call))} tokens · {describeCost(call.costInDollars)} ·{" "}
            {(call.durationMs / 1000).toFixed(1)}s{call.stopReason ? ` · stopped for ${call.stopReason}` : ""}
          </p>
          {call.reply ? <pre className="reply">{call.reply}</pre> : null}
          {call.tools.length > 0 ? (
            <ul className="tools">
              {call.tools.map((tool) => (
                <ToolView key={tool.position} tool={tool} />
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function tokensIn(call: CallJson): number {
  return call.inputTokens + call.cacheWriteTokens + call.cacheReadTokens + call.outputTokens;
}
