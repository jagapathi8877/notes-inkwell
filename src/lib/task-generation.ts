import { z } from "zod";

export const taskTitleSchema = z.object({ title: z.string().trim().min(1, "Add a title first").max(500, "Keep the title under 500 characters") });

export const taskGenerationConfig = {
  max_output_tokens: 65536,
  thinking_level: "medium" as const,
};

export const taskGenerationModel = "gemini-3.5-flash-lite";