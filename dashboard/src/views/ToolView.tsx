import type { CallJson } from "../types.ts";
import { Status } from "./Status.tsx";

type Tool = CallJson["tools"][number];

export function ToolView({ tool }: { tool: Tool }) {
  const path = (tool.input as { path?: unknown } | null)?.path;
  return (
    <li>
      <details>
        <summary>
          <code>{tool.tool}</code>
          {typeof path === "string" ? ` ${path}` : ""} {tool.failed ? <Status text="Refused" good={false} /> : null}
        </summary>
        <p className="label">Input</p>
        <pre>{JSON.stringify(tool.input, null, 2)}</pre>
        <p className="label">Output</p>
        <pre>{tool.output}</pre>
      </details>
    </li>
  );
}
