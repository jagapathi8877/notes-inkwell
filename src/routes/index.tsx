import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Inkwell — Your private notes" },
      { name: "description", content: "Sign in to write, save and edit your personal notes." },
      { property: "og:title", content: "Inkwell — Your private notes" },
      { property: "og:description", content: "Sign in to write, save and edit your personal notes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

type Note = { id: string; title: string; body: string; updated_at: string };

function Index() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!ready) return <div className="min-h-screen" />;
  return session ? <Notes email={session.user.email ?? ""} /> : <Auth />;
}

function Auth() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = mode === "in"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    setBusy(false);
    if (error) return void toast.error(error.message);
    if (mode === "up" && !data.session) toast.success("Check your email to confirm your account.");
  }
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="paper w-full max-w-sm space-y-4 p-8">
        <h1 className="font-display text-4xl">Inkwell</h1>
        <p className="text-sm text-muted-foreground">{mode === "in" ? "Welcome back. Sign in to your notes." : "Create an account to start writing."}</p>
        <Input type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input type="password" placeholder="Password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" className="w-full" disabled={busy}>{mode === "in" ? "Log in" : "Sign up"}</Button>
        <button type="button" className="w-full text-sm text-muted-foreground underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "No account? Sign up" : "Have an account? Log in"}
        </button>
      </form>
    </main>
  );
}

export function Notes({ email }: { email: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    const { data, error } = await supabase.from("notes").select("id,title,body,updated_at").order("updated_at", { ascending: false });
    if (error) toast.error(error.message); else setNotes(data);
  }
  useEffect(() => { load(); }, []);

  function open(n: Note | null) {
    setSelected(n?.id ?? null); setTitle(n?.title ?? ""); setBody(n?.body ?? "");
  }
  async function save() {
    if (!title.trim()) return void toast.error("Add a title");
    setSaving(true);
    const res = selected
      ? await supabase.from("notes").update({ title, body }).eq("id", selected).select("id").single()
      : await supabase.from("notes").insert({ title, body }).select("id").single();
    setSaving(false);
    if (res.error) return void toast.error(res.error.message);
    setSelected(res.data.id);
    toast.success("Saved");
    load();
  }

  async function deleteNote() {
    if (!selected) return;
    setDeleting(true);
    const { error } = await supabase.from("notes").delete().eq("id", selected);
    setDeleting(false);
    if (error) return void toast.error(error.message);
    open(null);
    toast.success("Note deleted");
    load();
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-5xl gap-6 px-4 py-8 md:grid-cols-[260px_1fr]">
      <aside className="space-y-3">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-3xl">Inkwell</h1>
          <button className="text-xs text-muted-foreground underline" onClick={() => supabase.auth.signOut()}>Log out</button>
        </div>
        <p className="truncate text-xs text-muted-foreground">{email}</p>
        <Button className="w-full" onClick={() => open(null)}>+ New note</Button>
        <ul className="space-y-1">
          {notes.map((n) => (
            <li key={n.id}>
              <button onClick={() => open(n)} className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${selected === n.id ? "bg-accent" : ""}`}>
                <div className="truncate font-medium">{n.title}</div>
                <div className="text-xs text-muted-foreground">{new Date(n.updated_at).toLocaleString()}</div>
              </button>
            </li>
          ))}
          {notes.length === 0 && <li className="px-3 text-sm text-muted-foreground">No notes yet.</li>}
        </ul>
      </aside>
      <section className="paper flex flex-col gap-4 p-6">
        <Input aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} className="font-display border-0 text-2xl shadow-none focus-visible:ring-0" />
        <Textarea aria-label="Note" placeholder="Write your note…" value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[360px] flex-1 border-0 shadow-none focus-visible:ring-0" />
        <div className="flex justify-end gap-2">
          {selected && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button disabled={deleting || saving}>
                  {deleting ? "Deleting…" : "Delete note"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="relative overflow-hidden rounded-2xl border-primary/20 bg-card/80 shadow-2xl shadow-primary/20 backdrop-blur-xl before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-24 before:bg-gradient-to-b before:from-primary-foreground/40 before:to-transparent">
                <AlertDialogHeader className="relative">
                  <AlertDialogTitle className="font-display text-2xl">Delete this note?</AlertDialogTitle>
                  <AlertDialogDescription>
                    “{title}” will be permanently removed. This action cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter className="relative">
                  <AlertDialogCancel>Keep note</AlertDialogCancel>
                  <AlertDialogAction onClick={deleteNote}>Yes, delete note</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <Button onClick={save} disabled={saving || deleting}>{selected ? "Save changes" : "Create note"}</Button>
        </div>
      </section>
    </main>
  );
}
