import { describeCounts } from "../format.ts";
import type { CheckJson } from "../types.ts";
import { Status } from "./Status.tsx";
import { TableBox } from "./TableBox.tsx";

const kinds: Record<string, string> = { types: "Type check", agent_tests: "Tests", hidden_tests: "Hidden tests" };

export function ChecksTable({ checks }: { checks: CheckJson[] }) {
  if (checks.length === 0) return <p>No checks were saved for this run.</p>;

  return (
    <TableBox label="Checks">
      <thead>
        <tr>
          <th scope="col">When</th>
          <th scope="col">Check</th>
          <th scope="col">Result</th>
          <th scope="col">Tests</th>
          <th scope="col">Output</th>
        </tr>
      </thead>
      <tbody>
        {checks.map((check, index) => (
          <tr key={index}>
            <td>{check.loop === 0 ? "Before the agents" : `Loop ${check.loop}`}</td>
            <th scope="row">{kinds[check.kind] ?? check.kind}</th>
            <td>
              <Status text={check.passed ? "Passed" : "Failed"} good={check.passed} />
            </td>
            <td>{describeCounts(check.counts)}</td>
            <td>{check.output ? <Output text={check.output} /> : null}</td>
          </tr>
        ))}
      </tbody>
    </TableBox>
  );
}

function Output({ text }: { text: string }) {
  return (
    <details>
      <summary>Show</summary>
      <pre>{text}</pre>
    </details>
  );
}
