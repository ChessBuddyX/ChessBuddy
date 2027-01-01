"use client";

import { api } from "@/app/apiClient";
import { useGuest } from "../guest/GuestProvider";
import { useAppRouter } from "@/app/useAppRouter";
import { memo, useRef, useState, useTransition, type FormEvent } from "react";
import type { SavedGameData } from "@/app/hooks/chess/useChessGame";

type Analysis = SavedGameData & {
  metadata: { white: string; black: string };
};

function SaveAnalysis({ analysis }: { analysis: Analysis }) {
  const { guest, prompt } = useGuest();
  const router = useAppRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [saving, setSaving] = useState(false);
  const [opening, startTransition] = useTransition();
  const [error, setError] = useState("");
  const { white, black } = analysis.metadata;
  const suggestedTitle = white.trim() && black.trim()
    ? `${white.trim()} vs ${black.trim()}`.slice(0, 100)
    : "My analysis";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guest) return prompt("save");
    if (saving) return;
    const title = String(new FormData(event.currentTarget).get("title")).trim();
    if (!title) {
      setError("Enter a title for this game.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post("/api/games", { title, analysis });
      if (!data.game?._id) throw new Error("Missing saved game");
      // Next can keep this route mounted. Release the modal before navigation.
      dialog.current?.close();
      startTransition(() => router.replace(`/games/${data.game._id}`));
    } catch (err) {
      setError((api.isAxiosError(err) && err.response?.data?.message) ||
        "Couldn’t save the analysis. Your moves are still here. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button type="button" aria-label="Save to My Games" aria-haspopup="dialog" disabled={opening || saving}
        className="cursor-pointer whitespace-nowrap rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 max-lg:px-2"
        onClick={() => {
          if (guest) return prompt("save");
          setError("");
          dialog.current?.showModal();
          dialog.current?.querySelector("input")?.select();
        }}>
        <span>Save to <span className="max-[430px]:block">My Games</span></span>
      </button>
      <dialog ref={dialog} aria-labelledby="save-analysis-heading"
        onCancel={event => { if (saving) event.preventDefault(); }}
        className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-border bg-surface p-5 text-foreground backdrop:bg-black/65">
        <form onSubmit={save}>
          <h2 id="save-analysis-heading" className="text-lg font-semibold">Save to My Games</h2>
          <p className="mt-2 text-sm text-muted">
            Save all variations and player names, then open the game at this position.
          </p>
          <label className="mt-5 block text-sm font-medium">
            Game title
            <input name="title" required maxLength={100} defaultValue={suggestedTitle} disabled={saving}
              className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-base" />
          </label>
          {error && <p role="alert" className="mt-3 text-sm text-red-500">{error}</p>}
          <div className="mt-5 flex justify-end gap-4 text-sm font-semibold">
            <button type="button" disabled={saving} onClick={() => dialog.current?.close()}
              className="cursor-pointer px-2 text-muted">Cancel</button>
            <button type="submit" disabled={saving}
              className="cursor-pointer rounded-lg bg-primary px-5 py-3 text-primary-foreground disabled:opacity-60">
              {saving ? "Saving…" : "Save game"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export default memo(SaveAnalysis);
