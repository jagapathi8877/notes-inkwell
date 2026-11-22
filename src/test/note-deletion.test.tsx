import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Notes } from "@/routes/index";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    auth: { signOut: vi.fn() },
  },
}));

type TestNote = { id: string; title: string; body: string; updated_at: string };
let notes: TestNote[];

beforeEach(() => {
  notes = [{ id: "note-1", title: "Test note", body: "Note body", updated_at: "2026-11-22T09:00:00Z" }];
  mocks.from.mockReset();
  mocks.from.mockImplementation(() => ({
    select: () => ({
      order: async () => ({ data: notes, error: null }),
    }),
    delete: () => ({
      eq: async (_column: string, id: string) => {
        notes = notes.filter((note) => note.id !== id);
        return { error: null };
      },
    }),
  }));
});

describe("Note deletion", () => {
  it("deletes the open note after on-site confirmation and clears the editor", async () => {
    render(<Notes email="writer@example.com" />);

    fireEvent.click(await screen.findByRole("button", { name: /Test note/ }));
    fireEvent.click(screen.getByRole("button", { name: "Delete note" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Yes, delete note" }));

    await waitFor(() => expect(notes).toEqual([]));
    await waitFor(() => expect(screen.getByLabelText("Title")).toHaveValue(""));
    expect(screen.queryByRole("button", { name: /Test note/ })).not.toBeInTheDocument();
  });

  it("keeps the note when the on-site confirmation is cancelled", async () => {
    render(<Notes email="writer@example.com" />);

    fireEvent.click(await screen.findByRole("button", { name: /Test note/ }));
    fireEvent.click(screen.getByRole("button", { name: "Delete note" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep note" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(notes).toHaveLength(1);
    expect(screen.getByLabelText("Title")).toHaveValue("Test note");
  });
});
