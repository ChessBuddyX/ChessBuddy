"use client";

import type { ReactNode, RefObject } from "react";
import { ChevronRight, X, type LucideIcon } from "lucide-react";

type Props = {
  title: string;
  icon: LucideIcon;
  busy: boolean;
  onClose: () => void;
  dialog: RefObject<HTMLDialogElement | null>;
  children: ReactNode;
};

export default function GameImportDialog({ title, icon: Icon, busy, onClose, dialog, children }: Props) {
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}
        className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border border-border bg-surface p-3.5 text-left text-sm font-semibold transition-colors hover:border-purple/50 hover:bg-surface-elevated">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-purple/10 text-purple"><Icon size={18} /></span>
        {title}
        <ChevronRight className="ml-auto shrink-0 text-muted" size={16} />
      </button>
      <dialog ref={dialog} aria-label={title} onClose={onClose}
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-2xl border border-border bg-surface text-foreground shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
        <div className="flex max-h-[90dvh] flex-col overflow-y-auto">
          <header className="flex shrink-0 items-center justify-between gap-2 px-4 py-3 sm:px-6">
            <h2 className="font-bold sm:text-lg">{title}</h2>
            <button type="button" aria-label="Close" onClick={close} disabled={busy}
              className="cursor-pointer rounded-lg p-2 text-muted hover:bg-white/5 disabled:opacity-40"><X size={18} /></button>
          </header>
          {children}
        </div>
      </dialog>
    </>
  );
}
