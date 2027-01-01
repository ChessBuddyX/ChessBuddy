import { useState } from "react";
import { Copy } from "lucide-react";
import ActionDialog from "../ActionDialog";

export default function CopyFen({ fen }: { fen: string }) {
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(fen);
      setCopied(fen);
    } catch {
      setCopied("");
      setManual(fen);
    }
  }

  return <>
    <button type="button" onClick={copy}>{copied === fen ? "FEN copied" : "Copy FEN"}</button>
    {manual && <ActionDialog icon={Copy} title="Copy position" cancelLabel="Done" onCancel={() => setManual("")}
      message="Automatic copying is unavailable. Copy the FEN below.">
      <textarea readOnly aria-label="Position (FEN)" value={manual} rows={3} spellCheck={false}
        onFocus={event => event.currentTarget.select()}
        className="mt-3 block w-full resize-none rounded-lg border border-border bg-background p-3 font-mono text-base font-normal text-foreground wrap-anywhere" />
    </ActionDialog>}
  </>;
}
