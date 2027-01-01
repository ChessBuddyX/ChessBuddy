import { useEffect, useState } from "react";
import { playerStorage } from "@/app/playerStorage";
import type { LearnAnswer } from "@/lib/techniqueGame";

const endpoint = "/api/learn/progress";
const guestKey = "learn.completed";

async function readProgress(guest: boolean) {
  if (guest) return JSON.parse(playerStorage.getItem(guestKey) ?? "[]") as string[];
  const response = await fetch(endpoint, { cache: "no-store" });
  if (!response.ok) throw new Error("Unable to load progress");
  return (await response.json()).completed as string[];
}

export function useProgress(guest: boolean) {
  const [completed, setCompleted] = useState<string[]>();
  const [loadingFailed, setLoadingFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [unsaved, setUnsaved] = useState<LearnAnswer>();

  useEffect(() => {
    let active = true;
    readProgress(guest).then(
      steps => { if (active) setCompleted(steps); },
      () => { if (active) setLoadingFailed(true); },
    );
    return () => { active = false; };
  }, [guest, attempt]);

  function retryLoad() {
    setLoadingFailed(false);
    setAttempt(value => value + 1);
  }

  async function save(step: LearnAnswer) {
    if (!completed || completed.includes(step.id) || saving || (unsaved && unsaved.id !== step.id)) return;
    setSaving(true);
    try {
      if (guest) {
        const updated = [...completed, step.id];
        playerStorage.setItem(guestKey, JSON.stringify(updated));
        setCompleted(updated);
      } else {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify("move" in step ? { id: step.id, move: step.move, plan: step.plan } : step),
          keepalive: true,
        });
        if (!response.ok) throw new Error("Unable to save progress");
        setCompleted((await response.json()).completed);
      }
      setUnsaved(undefined);
    } catch {
      setUnsaved(step);
    } finally {
      setSaving(false);
    }
  }

  return { completed, loadingFailed, retryLoad, save, saving, unsaved };
}
