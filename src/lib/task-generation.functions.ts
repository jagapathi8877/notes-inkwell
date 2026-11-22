import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { taskTitleSchema } from "./task-generation";

export const generateTasks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => taskTitleSchema.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env['GEMINI_API_KEY'];
    if (!apiKey) return { body: null, error: "Gemini is not configured yet. Add the Gemini API key to enable Generate." };
    try {
      const { generateTaskList } = await import("./task-generation.server");
      return { body: await generateTaskList(data.title, apiKey), error: null };
    } catch (error) {
      console.error("Gemini task generation failed", error instanceof Error ? error.message : "Unknown error");
      const status = error && typeof error === "object" && "status" in error ? error.status : undefined;
      const message = status === 401 || status === 403
        ? "Gemini could not authorize this request. Check your Google AI Studio key and model access."
        : status === 429
          ? "Gemini's usage limit has been reached. Check your Google AI Studio quota before trying again."
          : status === 404
            ? "Gemini 3.5 Flash-Lite is unavailable for this key. Your note has not been changed."
            : status === 503
              ? "Gemini 3.5 Flash-Lite is experiencing high demand. Try again later; your note has not been changed."
              : "Gemini could not generate the list. Your note has not been changed.";
      return { body: null, error: message };
    }
  });