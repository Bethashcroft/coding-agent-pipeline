import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

export class ToolError extends Error {}

export type Tool = {
  definition: Anthropic.Tool;
  run: (input: unknown) => Promise<string>;
};

type ToolSettings<Input extends z.ZodObject> = {
  name: string;
  description: string;
  input: Input;
  run: (input: z.infer<Input>) => Promise<string>;
};

export function defineTool<Input extends z.ZodObject>(settings: ToolSettings<Input>): Tool {
  return {
    definition: {
      name: settings.name,
      description: settings.description,
      input_schema: inputSchema(settings.input),
      strict: true,
    },
    run: async (input) => settings.run(checkInput(settings.input, input)),
  };
}

function inputSchema(input: z.ZodObject): Anthropic.Tool.InputSchema {
  const { $schema, ...schema } = z.toJSONSchema(input);
  return { ...schema, type: "object" };
}

function checkInput<Input extends z.ZodObject>(schema: Input, input: unknown): z.infer<Input> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ToolError(`The input is not valid.\n${z.prettifyError(result.error)}`);
  return result.data;
}
