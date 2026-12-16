import type { Comment } from "../agents/review.ts";
import type { Checks } from "../checks/types.ts";

const noNewTests = "The number of passing tests did not go up. Keep the old tests and add new ones.";

export function findWork(reviewComments: Comment[], checks: Checks, newTests: number): Comment[] {
  if (reviewComments.length > 0) return reviewComments.map(sendToOwner);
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
  if (comment.file.startsWith("src/")) return { ...comment, for: "writer" };
  if (comment.file.startsWith("tests/")) return { ...comment, for: "tester" };
  return comment;
}
