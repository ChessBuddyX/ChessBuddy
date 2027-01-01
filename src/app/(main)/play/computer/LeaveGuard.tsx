import { useEffect } from "react";
import { useGameExit } from "@/app/hooks/useGameExit";
import ActionDialog from "@/app/components/ActionDialog";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { Flag } from "lucide-react";
import type { LiveGame } from "./liveGame";

export default function LeaveGuard({ game, resign }: {
  game: LiveGame;
  resign: (proceed?: () => void) => void;
}) {
  const { guest } = useGuest();
  const { intent, ask } = useGameExit({ enabled: !guest });

  useEffect(() => {
    if (guest) return;
    // End the local match on departure so browser history cannot resume its clock.
    function depart() {
      game.act("resign", Date.now());
    }

    function restore(event: PageTransitionEvent) {
      if (event.persisted && game.snapshot().result) location.reload();
    }

    window.addEventListener("pagehide", depart);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", depart);
      window.removeEventListener("pageshow", restore);
    };
  }, [game, guest]);

  return <>
    <button className="inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-gold hover:text-gold"
      onClick={() => ask({})}><Flag size={13} /> Resign</button>
    {intent && <ActionDialog icon={Flag} danger
      title={intent.proceed ? "Leave this game?" : "Resign this game?"}
      message={intent.proceed ? "Leaving ends this game without saving it." : "Resigning ends the game and counts as a loss."}
      cancelLabel="Keep playing" action={intent.proceed ? "Leave game" : "Resign"}
      onCancel={() => ask(null)} onConfirm={() => resign(intent.proceed)} />}
  </>;
}
