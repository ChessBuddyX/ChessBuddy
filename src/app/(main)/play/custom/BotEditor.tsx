import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Castle, Crosshair, Flame, Pause, Pencil, Play, Scale, Swords } from "lucide-react";
import { forest } from "@/lib/forest/cast";
import OriginMenu from "@/app/components/OriginMenu";
import type { Format } from "@/lib/bots";
import { openings, traits, voicePacks, voiceSample, type BotSettings } from "@/lib/customBots";
import { searchPlan } from "../computer/botStrategy";
import ForestPortrait from "./ForestPortrait";
import s from "./custom.module.css";

const controls = {
  aggression: { title: "Aggression", description: "Press the attack" },
  defense: { title: "Defense", description: "Protect pieces" },
  risk: { title: "Risk taking", description: "Try sacrifices" },
  trades: { title: "Trading", description: "Exchange pieces" },
};
const presets = [
  { name: "Balanced", icon: Scale, values: { aggression: 50, defense: 50, risk: 50, trades: 50 } },
  { name: "Attacker", icon: Swords, values: { aggression: 95, defense: 35, risk: 80, trades: 20 } },
  { name: "Fortress", icon: Castle, values: { aggression: 25, defense: 95, risk: 10, trades: 75 } },
  { name: "Gambiteer", icon: Flame, values: { aggression: 80, defense: 40, risk: 100, trades: 10 } },
];
const firstMove = ["Let Stockfish choose", "Play 1.e4 as White", "Play 1.d4 as White", "Play 1.c4 as White"];
const voices = [...voicePacks.keys(), -1];

function VoicePreview({ voice }: { voice: number }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const player = audio.current;
    return () => player?.pause();
  }, []);
  return <>
    <audio ref={audio} preload="none" src={voiceSample(voice)}
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    <button type="button" className={s.preview} disabled={voice < 0}
      aria-label={failed ? "Retry voice preview" : playing ? "Pause voice preview" : "Preview voice"}
      title={failed ? "Retry voice preview" : playing ? "Pause voice preview" : "Preview voice"} onClick={() => {
      const player = audio.current!;
      if (playing) return player.pause();
      setFailed(false);
      player.currentTime = 0;
      void player.play().catch(() => setFailed(true));
    }}>{failed ? "Retry" : playing ? <Pause size={16}/> : <Play size={16}/>}</button>
  </>;
}

type EditorProps = {
  bot: BotSettings;
  format: Format;
  change: (patch: Partial<BotSettings>) => void;
};

export default function BotEditor({ bot, format, change }: EditorProps) {
  const plan = searchPlan(bot.rating, format);
  const style = presets.find(({ values }) => traits.every(key => values[key] === bot[key]))?.name;
  return <div className={s.editor}>
    <section className={s.panel} aria-label="Bot identity">
      <div className={s.spotlight} style={{ "--glow": forest[bot.avatar].color } as CSSProperties}>
        <ForestPortrait avatar={bot.avatar} className={s.hero} />
        <label className={s.name}>
          Bot name
          <span>
            <input type="text" value={bot.name} maxLength={24} autoComplete="off" aria-label="Bot name"
              placeholder="Name your bot" onChange={e => change({ name: e.target.value })} />
            <Pencil size={15} aria-hidden />
          </span>
          <span aria-hidden="true"><Crosshair size={14}/><b>{bot.rating}</b> · {style ?? "Custom style"}</span>
        </label>
      </div>
      <fieldset>
        <legend className={s.label}>
          Character <span className="float-right font-normal text-muted">{forest[bot.avatar].species}</span>
        </legend>
        <div className={s.characters}>
          {forest.map(({ name, species }, avatar) => <button key={name} type="button" aria-label={name}
            title={species} aria-pressed={bot.avatar === avatar} onClick={() => change({ avatar })} className={s.face}>
            <ForestPortrait avatar={avatar} className="aspect-square w-full max-w-16" />
            {name}
          </button>)}
        </div>
      </fieldset>
      <div>
        <h2 className={s.label}>Voice <span className="float-right font-normal text-muted">ElevenLabs</span></h2>
        <div className={s.voice}>
          <OriginMenu label="Voice" value={bot.voice} options={voices} maxHeight={350}
            format={i => i < 0 ? "Text only" : voicePacks[i].name + " · " + voicePacks[i].style}
            onSelect={voice => change({ voice })} />
          <VoicePreview key={bot.voice} voice={bot.voice}/>
        </div>
      </div>
      <div>
        <h2 className={s.label}>Opening preference</h2>
        <OriginMenu label="Opening preference" value={bot.opening} options={openings}
          format={opening => opening + " · " + firstMove[openings.indexOf(opening)]}
          onSelect={opening => change({ opening })} />
      </div>
    </section>
    <section className={s.panel} aria-label="Playing strength and style">
      <div className={s.rating}>
        <label htmlFor="rating" className={s.value}>
          Estimated rating <strong>{bot.rating}</strong>
        </label>
        <input type="range" className={s.range} id="rating" min={500} max={3000} step={1} value={bot.rating}
          style={{ "--fill": (bot.rating - 500) / 25 + "%" } as CSSProperties}
          onChange={e => change({ rating: +e.target.value })}/>
        <div className={s.scale}>
          <span>500</span><span>Depth limit {plan.depth} · {plan.time} ms max</span><span>3000</span>
        </div>
      </div>
      <fieldset>
        <legend className={s.label}>Playing style</legend>
        <div className={s.presets}>
          {presets.map(({ name, icon: Icon, values }) => <button type="button" key={name} className={s.preset}
            aria-pressed={style === name} onClick={() => change(values)}><Icon size={18}/>{name}</button>)}
        </div>
      </fieldset>
      <div className={s.traits}>
        {traits.map(key => {
          const { title, description } = controls[key];
          return <div key={key}>
            <label htmlFor={key} className={s.value}>{title} <strong>{bot[key]}%</strong></label>
            <input type="range" className={s.range} id={key} min={0} max={100} value={bot[key]}
              style={{ "--fill": bot[key] + "%" } as CSSProperties}
              aria-describedby={key+"-hint"} onChange={e => change({ [key]: +e.target.value })} />
            <p id={key+"-hint"}>{description}</p>
          </div>;
        })}
      </div>
    </section>
  </div>;
}
