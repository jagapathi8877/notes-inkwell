import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Notes } from "@/routes/index";
import { taskGenerationConfig, taskGenerationModel, taskTitleSchema } from "@/lib/task-generation";

const mocks = vi.hoisted(() => ({ generate: vi.fn(), from: vi.fn() }));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-start")>(),
  useServerFn: () => mocks.generate,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: mocks.from, auth: { signOut: vi.fn() } },
}));

beforeEach(() => {
  mocks.generate.mockReset();
  mocks.from.mockReset();
  mocks.from.mockReturnValue({ select: () => ({ order: async () => ({ data: [], error: null }) }) });
});

describe("Title-to-task generation", () => {
  it("fills the editable note body using the entered title without saving automatically", async () => {
    mocks.generate.mockResolvedValue({ body: "- [ ] Pack a bag\n- [ ] Book transport", error: null });
    render(<Notes email="writer@example.com" />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Plan my trip" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(screen.getByLabelText("Note")).toHaveValue("- [ ] Pack a bag\n- [ ] Book transport"));
    expect(mocks.generate).toHaveBeenCalledWith({ data: { title: "Plan my trip" } });
    expect(mocks.from.mock.calls.every((call) => call[0] === "notes")).toBe(true);
    expect(mocks.from).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "- [ ] Pack two bags" } });
    expect(screen.getByLabelText("Note")).toHaveValue("- [ ] Pack two bags");
  });

  it("requires a nonblank title", () => {
    expect(taskTitleSchema.safeParse({ title: "  " }).success).toBe(false);
    expect(taskTitleSchema.parse({ title: " Plan my trip " }).title).toBe("Plan my trip");
  });

  it("preserves the requested Gemini model and generation settings", () => {
    expect(taskGenerationModel).toBe("gemini-3.5-flash-lite");
    expect(taskGenerationConfig).toEqual({ max_output_tokens: 65536, thinking_level: "medium" });
  });

  it("leaves the existing text untouched if replacement is cancelled", async () => {
    render(<Notes email="writer@example.com" />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Plan my trip" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "My existing plan" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Keep text" }));
    expect(mocks.generate).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Note")).toHaveValue("My existing plan");
  });

  it("keeps the note body on Gemini failure and releases loading state", async () => {
    mocks.generate.mockResolvedValue({ body: null, error: "Gemini unavailable" });
    render(<Notes email="writer@example.com" />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Plan my trip" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "My existing plan" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Generate list" }));
    await waitFor(() => expect(mocks.generate).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
    expect(screen.getByLabelText("Note")).toHaveValue("My existing plan");
    expect(screen.getByRole("button", { name: "Generate" })).toBeEnabled();
  });
});