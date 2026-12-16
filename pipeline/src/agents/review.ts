import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { readJson } from "../readJson.ts";

const reviewShape = z.object({
  summary: z.string().describe("What you think of the work, in one or two sentences"),
  comments: z
    .array(
      z.object({
        for: z.enum(["writer", "tester"]).describe("Who has to make the change"),
        file: z.string().describe("The file to change, such as src/index.ts"),
        comment: z.string().describe("What to change and why, specific enough to act on"),
      }),
    )
    .describe("The changes that must be made. Empty when the work is approved."),
});

const { type, schema } = zodOutputFormat(reviewShape);

export const reviewFormat = { type, schema };

export type Review = z.infer<typeof reviewShape>;

export type Comment = Review["comments"][number];

export function readReview(text: string): Review | null {
  return readJson(text, reviewShape);
}

export function describeComment({ file, comment }: Comment): string {
  return `${file}: ${comment}`;
}
