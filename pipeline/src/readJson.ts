import type { z } from "zod";

export function readJson<Shape extends z.ZodType>(text: string, shape: Shape): z.infer<Shape> | null {
  try {
    return shape.parse(JSON.parse(text));
  } catch {
    return null;
  }
}
