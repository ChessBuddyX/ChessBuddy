import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { TriangleAlert, type LucideIcon } from "lucide-react";

type Content = {
  id?: string;
  title: string;
  subject?: string;
  message: string;
  icon?: LucideIcon;
  cancelLabel?: string;
  danger?: boolean;
};

type Confirmation = Content & { action: string; onConfirm: () => void };
type Props = (Confirmation | (Content & { action?: never; onConfirm?: never })) & {
  onCancel: () => void;
  children?: ReactNode;
};

export default function ActionDialog({
  id, title, subject, message, icon: Icon = TriangleAlert, cancelLabel = "Cancel",
  action, danger, onCancel, onConfirm, children,
}: Props) {
  const uid = useId();
  const prefix = id ?? uid;
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const popup = dialog.current!;
    popup.showModal();
    return () => popup.close();
  }, []);

  return (
    <dialog ref={dialog} data-action-dialog aria-labelledby={prefix + "-title"} aria-describedby={prefix + "-description"}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onCancel(); }}
      onClick={event => { if (event.target === event.currentTarget) onCancel(); }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/65 backdrop:backdrop-blur-sm motion-safe:transition-[opacity,scale] motion-safe:duration-150 motion-safe:starting:scale-95 motion-safe:starting:opacity-0 sm:w-[25rem]">
      <div className="p-4 text-center wrap-anywhere sm:p-6">
        <div className={`mx-auto grid size-9 place-items-center rounded-full sm:size-12 ${danger ? "bg-red-500/10 text-red-500" : "bg-primary/10 text-primary"}`}>
          <Icon aria-hidden className="size-5 sm:size-6" />
        </div>
        <h2 id={prefix + "-title"} className="mt-2 text-lg font-bold tracking-tight sm:mt-4 sm:text-xl">{title}</h2>
        <div id={prefix + "-description"} className="mt-1.5 space-y-1.5 text-sm sm:mt-2 sm:space-y-2">
          {subject && <p className="font-semibold sm:text-base" dir="auto">{subject}</p>}
          <p className="leading-5 text-muted sm:leading-relaxed">{message}</p>
        </div>
        {children}
        <div className={`mt-4 grid gap-2 text-sm font-semibold sm:mt-6 sm:gap-3 ${onConfirm ? "grid-cols-2" : ""}`}>
          <button type="button" autoFocus={!!onConfirm} onClick={onCancel}
            className="min-h-11 cursor-pointer rounded-xl border border-border px-2 hover:bg-surface-elevated">
            {cancelLabel}
          </button>
          {onConfirm && <button type="button" onClick={onConfirm}
            className={`min-h-11 cursor-pointer rounded-xl px-2 ${danger ? "bg-red-600 text-white! hover:bg-red-700" : "bg-primary text-primary-foreground! hover:brightness-110"}`}>
            {action}
          </button>}
        </div>
      </div>
    </dialog>
  );
}

// Keep the pending action with its screen so navigating away cancels it.
export function useConfirmation() {
  const [pending, requestConfirmation] = useState<Confirmation | null>(null);
  const cancel = () => requestConfirmation(null);
  const confirmation = pending && <ActionDialog {...pending} onCancel={cancel} onConfirm={() => {
    cancel();
    pending.onConfirm();
  }} />;
  return { requestConfirmation, confirmation };
}
