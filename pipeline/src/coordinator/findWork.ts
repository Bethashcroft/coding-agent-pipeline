import type { Comment } from "../agents/review.ts";
import type { Checks } from "../checks/types.ts";

const noNewTests = "The number of passing tests did not go up. Keep the old tests and add new ones.";

export function findWork(reviewComments: Comment[], checks: Checks, newTests: number): Comment[] {
  if (reviewComments.length > 0) {
    const work = reviewComments.map(sendToOwner);
    if (checks.passed && newTests < 1) {
      return [...work, { for: "tester", file: "tests", comment: noNewTests }];
    }
    return work;
  }
  if (!checks.passed) {
    return [
      { for: "writer", file: "src", comment: "The checks fail. Fix the code if it is wrong." },
      { for: "tester", file: "tests", comment: "The checks fail. Fix the tests if they are wrong." },
    ];
  }
  if (newTests < 1) return [{ for: "tester", file: "tests", comment: noNewTests }];
  return [];
}

function sendToOwner(comment: Comment): Comment {
  const file = comment.file.replaceAll("\\", "/").replace(/^(\.?\/)+/, "");
  if (file === "src" || file.startsWith("src/")) return { ...comment, for: "writer" };
  if (file === "tests" || file.startsWith("tests/")) return { ...comment, for: "tester" };
  return comment;
}
