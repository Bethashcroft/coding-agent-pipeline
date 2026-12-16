import type { Review } from "../agents/review.ts";
import { exportRule, fixedRule, ruleTests, ruleWithBug } from "./files.ts";
import type { ScriptedReply } from "./scriptedReplies.ts";

const rulePath = "src/rules/buyOneGetOneFree.ts";

const read = (path: string) => ({ name: "read_file", input: { path } });
const write = (path: string, content: string) => ({ name: "write_file", input: { path, content } });
const review = (verdict: Review) => JSON.stringify(verdict);

const writerAddsRule: ScriptedReply[] = [
  [{ name: "list_files", input: {} }],
  [read("src/types.ts"), read("src/rules/amountOff.ts"), read("src/index.ts")],
  (index) => [write(rulePath, ruleWithBug), write("src/index.ts", index + exportRule)],
  "I added the buy-one-get-one-free rule and exported it.",
];

const testerFindsBug: ScriptedReply[] = [
  [read("tests/rules.test.ts")],
  [write("tests/buyOneGetOneFree.test.ts", ruleTests)],
  [{ name: "run_checks", input: {} }],
  "One test fails. When pens have different prices, the rule gives away the dearest one, not the cheapest.",
];

const reviewerSendsItBack: ScriptedReply[] = [
  [read(rulePath)],
  review({
    summary: "The tests are right and the rule is wrong when lines have different prices.",
    comments: [
      {
        for: "writer",
        file: rulePath,
        comment: "The prices are sorted from dearest to cheapest, so the dearest units are free. Sort them the other way.",
      },
    ],
  }),
];

const writerFixesBug: ScriptedReply[] = [
  [read(rulePath)],
  [write(rulePath, fixedRule)],
  "I sorted the prices from cheapest to dearest, so the cheapest units are the free ones.",
];

const reviewerApproves: ScriptedReply[] = [
  review({ summary: "The rule does what the task asks, and the tests would catch it if it didn't.", comments: [] }),
];

export const replies = [
  ...writerAddsRule,
  ...testerFindsBug,
  ...reviewerSendsItBack,
  ...writerFixesBug,
  ...reviewerApproves,
];
