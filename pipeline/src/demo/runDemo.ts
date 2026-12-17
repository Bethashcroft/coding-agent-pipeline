import { runCommand } from "../commands/runCommand.ts";
import type { Database } from "../database/types.ts";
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
Everything else is real: the files, the Docker sandbox, the type check, the tests and the loop.
`;

export async function runDemo({ root, sandbox, openDatabase, print, secondsBetweenReplies = 1 }: Demo): Promise<boolean> {
  print(notice);
  const succeeded = await runCommand({
    root,
    taskName: "buy-one-get-one",
    label: "demo-",
    scripted: true,
    connect: () => scriptedReplies(replies, secondsBetweenReplies),
    sandbox,
    openDatabase,
    print,
  });
  print("\nThis was a demo. The agents' replies above were written in advance, not by Claude.");
  return succeeded;
}
