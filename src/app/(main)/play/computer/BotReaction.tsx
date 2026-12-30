import { apiFetch } from "@/app/clientRequests";
import { useGuest } from "@/app/components/guest/GuestProvider";
import { playerStorage } from "@/app/playerStorage";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { bots } from "@/lib/bots";
import { greetings } from "@/lib/reef/dialogue";
import { expressionFor, type Reaction } from "./reactions";
import Portrait from "./Portrait";
import styles from "./BotReaction.module.css";

function Speech({ index, reaction }: { index: number; reaction: Reaction }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [muted, mute] = useState(() => playerStorage.getItem("reef-muted") === "yes");
  const [retry, replay] = useState(0);
  const [failed, fail] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const player = audio.current!;
    if (muted) return;
    const request = new AbortController();
    const { signal } = request;
    let url: string | undefined;
    async function speak() {
      fail(false);
      setLoading(true);
      try {
        if (reaction.mood === "ready" && reaction.text === greetings[bots[index].id]) {
          player.src = "/reef/" + bots[index].id + ".mp3";
        } else {
          const response = await apiFetch("/api/games/voice", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bot: index, text: reaction.text }), signal,
          });
          if (!response.ok || !response.headers.get("content-type")?.startsWith("audio/")) throw new Error();
          const clip = await response.blob();
          if (signal.aborted) return;
          url = URL.createObjectURL(clip);
          player.src = url;
        }
        await player.play();
      } catch {
        if (!signal.aborted) fail(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    const timer = window.setTimeout(speak, 0);
    return () => {
      window.clearTimeout(timer);
      request.abort();
      player.pause();
      player.removeAttribute("src");
      player.load();
      if (url) URL.revokeObjectURL(url);
    };
  }, [index, reaction, muted, retry]);

  return <div className={styles.controls}>
    <audio ref={audio} />
    {!muted && <button type="button" disabled={loading} title={failed ? "Retry voice" : "Replay voice"}
      aria-label={failed ? "Retry voice" : "Replay voice"} onClick={() => {
        const player = audio.current;
        if (failed || !player?.src) {
          replay(n => n + 1);
          return;
        }
        player.currentTime = 0;
        void player.play().catch(() => fail(true));
      }}>
      {failed ? "Retry" : <RotateCcw size={14} />}
    </button>}
    <button type="button" aria-label={muted ? "Unmute bot" : "Mute bot"} onClick={() => {
      mute(!muted);
      playerStorage.setItem("reef-muted", muted ? "no" : "yes");
    }}>{muted ? <VolumeX size={17}/> : <Volume2 size={17}/>}</button>
  </div>;
}

export default function BotReaction({ index, reaction, turn, source }: {
  index: number; reaction: Reaction; turn: number; source: string;
}) {
  const { guest } = useGuest();
  const bot = bots[index];
  const { mood, text, san } = reaction;
  return <div className={styles.panel} style={{ "--bot": bot.color } as CSSProperties} data-mood={mood}>
    <Portrait key={turn} index={index} source={source} mood={expressionFor(reaction)} className={styles.portrait} />
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-1 text-xs font-bold" style={{color: bot.color}}>
        {bot.name}
        {san && <span className="rounded bg-black/20 px-1 py-0.5 font-mono text-[11px] text-muted">{san}</span>}
        {!guest && <Speech index={index} reaction={reaction} />}
      </div>
      <p className={styles.line} aria-live="polite">{text}</p>
    </div>
  </div>;
}
