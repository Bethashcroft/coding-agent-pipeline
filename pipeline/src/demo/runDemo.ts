import type { Database } from "../database/types.ts";
import { runEval } from "../evals/runEval.ts";
import type { Sandbox } from "../sandbox/types.ts";
import { replies } from "./replies.ts";
import { scriptedReplies } from "./scriptedReplies.ts";

type Demo = {
  root: string;
  sandbox: Sandbox;
  openDatabase: () => Promise<Database>;
  print: (line: string) => void;
  secondsBetweenReplies?: number;
};

const notice = `This is a demo. The agents' replies were written in advance, so it needs no API key and costs nothing.
Everything else is real: the files, the Docker sandbox, the type check, the tests, the loop and the hidden tests that score the work.
`;

export async function runDemo({ root, sandbox, openDatabase, print, secondsBetweenReplies = 1 }: Demo): Promise<boolean> {
  print(notice);
  const succeeded = await runEval({
    root,
    names: ["buy-one-get-one"],
    label: "Demo",
    scripted: true,
    connect: () => scriptedReplies(replies, secondsBetweenReplies),
    sandbox,
    openDatabase,
    print,
  });
  print("\nThis was a demo. The agents' replies above were written in advance, not by Claude.");
  return succeeded;
}
