import { useId, useLayoutEffect, useRef, useState } from "react";
import type { MascotMood } from "../components/ToTMascot";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { heroes, WeaponArt, type Hero, type ArmedHero, type Weapon } from "./WarriorArt";
import s from "./Warriors.module.css";

const moods = {
  idle: "Idle", thinking: "Thinking", good: "Good", great: "Great",
  brilliant: "Brilliant", alert: "Alert", celebration: "Celebration", checkmate: "Checkmate",
} satisfies Record<MascotMood, string>;

// The shoulder carries the grip along an arc. Weapon angles are measured
// from vertical, so the wrist counter-rotates as the arm moves.
type Pose = [shoulder: number, weapon: number];
type Beat = [milliseconds: number, ...Pose];
const poses: Record<MascotMood, Pose> = {
  idle: [-14, 14], thinking: [-4, 23], good: [-26, 9], great: [-56, 14],
  brilliant: [-21, 17], alert: [-30, 0], celebration: [-51, 20], checkmate: [-16, -3],
};
const drills: Partial<Record<Weapon, Beat[]>> = {

  Longsword: [[0,-14,14],[1900,-14,14],[2330,-48,-6],[2560,2,66],[2750,-8,39],[3010,-36,3],[3680,-14,14],[5600,-14,14]],
  "Fire chakram": [[0,-14,14],[850,-14,14],[1150,9,21],[1470,-63,4],[1840,-26,18],[2110,-46,7],[2720,-14,14],[4800,-14,14]],

};
const shakes: Beat[] = [[0,-26,9],[115,-32,-3],[245,-20,24],[370,-32,-3],[520,-20,22],[680,-26,9]];

// Only the Eternal Pawn drops a weapon on Alert.
function useSwordDrop(dropped: boolean, reduced: boolean) {
  const ref = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    const [x, y, depth, angle] = [-39, 86, .46, 88];
    const pose = (dx: number, dy: number, scale: number, angle: number) =>
      `translate(${dx}px,${dy}px) scale(1,${scale}) rotate(${angle}deg)`;
    const floor = pose(x, y, depth, angle);
    const from = node.style.transform || "none";
    node.style.transform = dropped ? floor : "none";
    if (reduced || (!dropped && from === "none")) return;

    const flight = dropped ? node.animate([
      { transform: from, offset: 0 },
      { transform: from, offset: .12 },
      { transform: pose(x * .3, 5, .98, angle * .31), offset: .30 },
      { transform: pose(x * .7, y * .42, .85, angle * .71), offset: .47, easing: "ease-in" },
      { transform: floor, offset: .65, easing: "ease-out" },
      { transform: pose(x, y - 10, depth + .08, angle - 4), offset: .78, easing: "ease-in" },
      { transform: floor, offset: .9 },
      { transform: pose(x, y - 2, depth, angle + 1), offset: .95 },
      { transform: floor, offset: 1 },
    ], { duration: 680 }) : node.animate([
      { transform: from }, { transform: "none" },
    ], { duration: 340, easing: "cubic-bezier(.22,.72,.25,1)" });
    return () => {
      node.style.transform = getComputedStyle(node).transform;
      flight.cancel();
    };
  }, [dropped, reduced]);
  return ref;
}

function Arm({ mood, reduced, hero }: { hero: ArmedHero; mood: MascotMood; reduced: boolean }) {
  const arm = useRef<SVGGElement>(null);
  const wrist = useRef<SVGGElement>(null);
  const { weapon, dark, light } = hero;
  const dropped = mood === "alert" && weapon === "Longsword";
  const tool = useSwordDrop(dropped, reduced);

  useLayoutEffect(() => {
    const beats = mood === "idle" ? drills[weapon] : mood === "good" ? shakes : null;
    const joints = [arm.current!, wrist.current!];
    const animations: Animation[] = [];
    const settle = mood === "alert" ? 150 : 440;
    joints.forEach((joint, i) => {
      const angle = ([shoulder, blade]: Pose) => (i ? blade - shoulder : shoulder) + "deg";
      const from = getComputedStyle(joint).rotate;
      const to = angle(poses[mood]);
      joint.style.rotate = to;
      if (reduced) return;
      if (from !== "none") {
        animations.push(joint.animate([{ rotate: from }, { rotate: to }], {
          duration: settle, easing: "cubic-bezier(.22,.72,.25,1)",
        }));
      }
      if (beats) {
        const duration = beats[beats.length - 1][0];
        animations.push(joint.animate(beats.map(([at, a, b]) => ({
          rotate: angle([a, b]), offset: at / duration, easing: "ease-in-out",
        })), { delay: settle, duration, iterations: mood === "idle" ? Infinity : 1 }));
      }
    });
    return () => {
      // Keep the actual angle, even if the user interrupts a swing.
      for (const joint of joints) joint.style.rotate = getComputedStyle(joint).rotate;
      animations.forEach(animation => animation.cancel());
    };
  }, [mood, reduced, weapon]);

  return <g className={s.armed} transform="translate(134 155)">
    <g ref={arm}>
      <g className={s.sleeve}>
        <path d="M0 0H43" strokeWidth={19}/>
        <path d="M0 0H43" strokeWidth={13} stroke={`var(--gilt, ${dark})`}/>
        <path d="M21 -8V8M28 -8V8" stroke={`var(--ivory, ${light})`} strokeWidth="4"/>
      </g>
      <g className={s.grip}>
        <g ref={wrist}>
          <g ref={tool} className={s.weapon}><WeaponArt weapon={weapon}/></g>
          <g className={s.expression} opacity={dropped ? 0 : 1}>
            <rect x="-12" y="-11" width="24" height="23" rx={10} fill={`var(--ivory, ${light})`}/>
            <path d="M2 -5H10M3 2H11" stroke={`var(--bronze, ${dark})`} strokeWidth="2.5"/>
          </g>
          <g className={s.expression} opacity={dropped ? 1 : 0}>
            <path fill={light} d="M-10 7Q-15 2 -14 -11Q-12 -18 -7 -12L-5 -7 -2 -18Q1 -23 5 -18L5 -9 11 -15Q17 -18 17 -11L12 -3 18 -5Q25 -5 21 2L10 10Q0 16 -10 7Z"/>
            <path d="M-6 -2Q3 -4 4 4" fill="none" stroke={dark} strokeWidth="2.5"/>
          </g>
        </g>
      </g>
    </g>
  </g>;
}

function SerpentEye() {
  return <g className={s.serpentEye}>
    <path d="M-15 -2Q-4 -1 16 -11L13 1Q6 13 -9 6Z" fill="#ff5425" stroke="#261223"/>
    <path d="M-11 0 10 -6Q7 9 -6 5Z" fill="#ffca39" stroke="none"/>
    <path d="M-2 -3Q2 1 -2 7Q-6 1 -2 -3Z" fill="#270a20" stroke="none"/>
    <path d="M-15 -3Q2 -5 18 -14L13 -7Q0 -1 -15 0Z" fill="#241329" strokeWidth="1.8"/>
    <circle cx="3" cy="-2" r="2" fill="#ffffe2" stroke="none"/>
    <path className={s.spark} d="M7 -15 8 -7 16 -6 8 -5 7 2 6 -5 -1 -6 6 -7Z" fill="white" stroke="none"/>
  </g>;
}

function Face({ mood, hero }: { mood: MascotMood; hero: Hero }) {
  const { name, eyes } = hero;
  const pawn = name === "The Eternal Pawn";
  const fox = name === "Ember Fox";
  const owl = name === "Frostwing";
  const ronin = name === "Jade Ronin";
  const snake = name === "War Fan";
  const rook = name === "Iron Rook";
  const lit = rook || pawn || ronin;
  const ink = lit ? "#fff1b0" : "#251830";
  const cheering = mood === "great" || mood === "celebration";
  const smile = cheering || (rook && mood === "good");
  const shocked = mood === "alert" && (pawn || fox);
  const sad = mood === "alert" && (rook || ronin);
  const fangs = snake && mood === "alert";
  const evil = fox && mood === "checkmate";
  const signs = mood === "brilliant" && !ronin && !snake;
  const nod = ronin && mood === "good";
  const closed = ronin && (mood === "brilliant" || mood === "alert");
  const expression = sad ? "M-7 3Q0 -4 7 3" :
    mood === "thinking" || (ronin && mood === "brilliant") ? "M-6 0Q0 0 6 0" :
    mood === "checkmate" || (fox && signs) ? "M-8 1Q3 7 12 -6" :
    mood === "good" && !pawn ? "M-10 -2Q0 10 10 -2" : "M-7 0Q0 6 7 -1";
  return <g className={s.face} stroke={ink} strokeWidth="3" fill="none">
    {[-1,1].map(side => (
      <g key={side} transform={`translate(${100 + side * 19} 99) scale(${side} 1)`}>
        <g className={s.blink}>
          <g className={s.expression} opacity={cheering || signs || shocked || closed || nod || fangs || (snake && mood === "checkmate") || (pawn && side === 1 && mood === "good") ? 0 : 1}>
            <g className={s.gaze}>
              {lit ? <path fill={name === "The Eternal Pawn" ? "#fff19b" : eyes} stroke="none"
                d={rook ? "M-12 -3 12 -9V4L-12 7Z" : "M-11 -3 11 -9Q13 9 0 8Q-9 8 -11 -3Z"}/> :
              <>
                <path fill="#fffdf5" d={owl ? "M-12 -3 12 -9Q18 12 0 11Q-11 11 -12 -3Z" : "M-12 -2 13 -9Q8 13 -9 6Z"}/>
                <ellipse cx="-1" cy="0" rx="6" ry={owl ? 9 : 6} fill={eyes} stroke="none"/>
                <ellipse cy="0" rx={snake ? 1.8 : 3.6} ry="5.2" fill={ink} stroke="none"/>
                <circle cx="-2" cy="-2" r="1.8" fill="white" stroke="none"/>
              </>}
            </g>
          </g>
          {snake && <SerpentEye/>}
          <path className={s.expression} opacity={cheering || nod || (pawn && side === 1 && mood === "good") ? 1 : 0}
            d={nod ? "M-10 4L0 -6 10 4" : "M-9 3Q0 -11 9 3"} strokeWidth="4.5"/>
          <path className={s.expression} opacity={closed ? 1 : 0} d="M-9 0Q0 5 9 0" strokeWidth="4"/>
          <g className={s.surprise} opacity={shocked ? 1 : 0}>
            <ellipse rx="13" ry="14" fill="white" stroke="#281c35"/>
            <circle cx="-2" cy="1" r="4" fill="#281c35" stroke="none"/>
          </g>
          <g className={s.sign} opacity={signs ? 1 : 0}>
            {[-5,5].map(x => <g key={x} transform={`translate(${x} 0)`} fill="#42ffff" stroke="#093346" strokeWidth="2.8" paintOrder="stroke">
              <path d="M-3 -11H3L2 2H-2Z"/><circle cy="8" r="2.8"/>
            </g>)}
          </g>
        </g>
        <path className={s.brow} d="M-11 -6 11 -12" strokeWidth={lit ? 2.7 : 4}/>
      </g>
    ))}
    {rook && <g className={s.tear}>
      <path d="M123 102Q123 111 118 116A7 7 0 1 0 130 116Z" fill="#55cbff" stroke="#17345e" strokeWidth="2"/>
      <path d="M121 117V120" stroke="white" strokeWidth="2"/>
    </g>}
    {!owl && <g transform="translate(100 120)">
      <path className={s.expression} opacity={smile || shocked || fangs || evil ? 0 : 1} d={expression} />
      {snake && <g className={s.expression} opacity={fangs ? 1 : 0}>
        <path d="M-16 3Q0 -16 16 3Q0 10 -16 3Z" fill="#842340"/>
        <path d="M-14 -1 -6 -5 -9 10ZM14 -1 6 -5 9 10Z" fill="white" strokeWidth="1.8"/>
      </g>}
      {fox && <g className={s.expression} opacity={evil ? 1 : 0}>
        <path d="M-17 -4Q0 4 17 -7Q1 19 -17 -4Z" fill="#fffbda" strokeWidth="2.6"/>
        <path d="M-8 0 -6 4M7 -1 5 5" strokeWidth="1.6"/>
      </g>}
      <g className={s.surprise} opacity={shocked ? 1 : 0}>
        <ellipse cy="2" rx="7.5" ry="7" fill="#431d32" strokeWidth="2.5"/>
        <path d="M-4 5Q0 1 4 5Q0 9 -4 5Z" fill="#ff8594" stroke="none"/>
      </g>
      <g className={s.expression} opacity={smile ? 1 : 0}>
        <path d="M-10 -3Q0 0 10 -3Q8 8 0 8Q-8 8 -10 -3Z" fill="#491e33" strokeWidth="2"/>
        <path d="M-5 4Q0 0 5 4Q0 9 -5 4" fill="#ff7993" stroke="none"/>
      </g>
    </g>}
  </g>;
}

function Radiance({ id }: { id: string }) {
  return <g className={s.aura}>
    <circle cx="113" cy="118" r="117" fill={`url(#${id}-sun)`} stroke="none"/>
    <circle cx="106" cy="110" r="85" fill="none" stroke="#ffdc58" strokeWidth="1.5"/>
    {[-1,1].map(side => <g key={side} transform={`translate(110 124) scale(${side} 1)`}>
      <g className={s.wing} fill={`url(#${id}-gold)`} stroke="#fff3ab" strokeWidth="2">
        <path d="M37 25Q47 -14 62 -45Q77 -67 104 -111Q119 -68 91 -42L114 -56Q114 -27 83 -13L106 -19Q97 13 37 25Z"/>
        <path d="M53 8Q64 -23 91 -42M53 8Q68 -9 83 -13M67 -37 96 -84" fill="none"/>
      </g>
    </g>)}
  </g>;
}

type Motion = { duration: number; steps: [number, string][]; iterations?: number };
const motions: Partial<Record<MascotMood, Motion>> = {
  thinking: { duration: 2300, steps: [[.5, "rotate(-4deg) translateY(-3px)"]] },
  great: { duration: 1000, steps: [[.5, "translateY(-7px) scale(.99,1.01)"]] },
  brilliant: { duration: 2600, steps: [[.5, "translateY(-9px)"]] },
  alert: { duration: 400, iterations: 1, steps: [
    [.28, "translate(-5px,-13px) rotate(-3deg)"],
    [.62, "translateY(1px) scale(1.04,.95)"],
    [.83, "translateY(-3px)"],
  ] },
  checkmate: { duration: 700, iterations: 1, steps: [[.4, "translateX(-5px) rotate(-4deg)"]] },
  celebration: { duration: 680, iterations: 2, steps: [
    [.25, "scale(1.06,.9)"],
    [.55, "translateY(-17px) rotate(-5deg) scale(.97,1.03)"],
    [.82, "rotate(4deg) scale(1.03,.97)"],
  ] },
};
const breathe: Motion = { duration: 3600, steps: [[.5, "translateY(-2px)"]] };

function useBodyMotion(mood: MascotMood, reduced: boolean) {
  const body = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    const node = body.current!;
    const from = node.style.transform;
    node.style.transform = "none";
    if (reduced) return;
    // If a reaction changes mid-jump, land gently while the new pose takes shape.
    const startled = mood === "alert";
    const landing = !startled && from && from !== "none"
      ? node.animate([{ transform: from }, { transform: "none" }], { duration: 230, easing: "ease-out" })
      : null;
    const { duration, steps, iterations = Infinity } = motions[mood] ?? breathe;
    const loop = node.animate([
      { transform: startled && from ? from : "none", offset: 0, easing: "ease-in-out" },
      ...steps.map(([offset, transform]) => ({ transform, offset, easing: "ease-in-out" })),
      { transform: "none", offset: 1 },
    ], { duration, iterations, delay: landing ? 230 : 0 });
    return () => {
      node.style.transform = getComputedStyle(node).transform;
      landing?.cancel();
      loop.cancel();
    };
  }, [mood, reduced]);
  return body;
}

export function Warrior({ mood: requested, hero }: { hero: Hero; mood: MascotMood }) {
  const mood = hero.name !== "Frostwing" ? requested
    : requested === "good" ? "checkmate" : requested === "checkmate" ? "good" : requested;
  const id = useId();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const pawn = hero.name === "The Eternal Pawn";
  const fox = hero.name === "Ember Fox";
  const startled = pawn || fox;
  const calm = (!startled && mood === "alert") ||
    (mood === "thinking" && (hero.name === "Iron Rook" || hero.name === "Jade Ronin")) ||
    (mood === "brilliant" && !pawn && hero.name !== "Frostwing");
  const body = useBodyMotion(calm ? "idle" : mood, reduced);
  const { Portrait } = hero;
  const armed = hero.weapon !== null;
  return <svg data-art="" data-hero={hero.name} data-mood={mood} className={s.art} viewBox="0 0 240 232"
    aria-label={hero.name + ", " + moods[requested]} role="img"
    stroke="#211d34" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={id} x2=".4" y2="1">
        <stop stopColor="var(--ivory, #fffbe5)"/>
        <stop offset=".33" stopColor={`var(--ivory, ${"mid" in hero ? hero.mid : hero.light})`}/>
        <stop offset="1" stopColor={`var(--gilt, ${hero.dark})`}/>
      </linearGradient>
      <radialGradient id={id + "-sun"}>
        <stop stopColor="#ffdb48"/><stop offset=".65" stopColor="#f5a718" stopOpacity=".78"/><stop offset="1" stopColor="#ffb920" stopOpacity="0"/>
      </radialGradient>
      <linearGradient id={id + "-gold"} x2="0" y2="1">
        <stop stopColor="#fffbbc"/><stop offset=".52" stopColor="#ffcf35"/><stop offset="1" stopColor="#f0860e"/>
      </linearGradient>
    </defs>
    <ellipse cx={armed ? 106 : 120} cy="211" rx="66" ry="8" fill="#0c071b" opacity=".25" stroke="none"/>
    {pawn && <ellipse className={s.contact} cx="178" cy="224" rx="58" ry="6" fill="#0c071b" stroke="none"/>}
    {pawn && <Radiance id={id}/>}
    <g className={s.center} transform={armed ? undefined : "translate(20 0)"}>
      <g className={s.stance}>
        <g className={s.motion} ref={body}>
          <Portrait mood={mood} paint={`url(#${id})`} face={<Face mood={mood} hero={hero}/>}/>
          {armed && <Arm hero={hero} mood={mood} reduced={reduced}/>}
        </g>
      </g>
      {pawn && <g className={s.crown} fill="#ffe072">
        <path d="M60 35 49 8 68 17 77 0 89 17 106 5 99 35Z"/>
        <path d="M74 20 79 14 84 20 79 27Z" fill="#db4a55"/>
      </g>}
    </g>
    {pawn && <path className={s.impact} d="M114 211 101 203M122 199 119 188M222 184 218 197M237 199 228 208" stroke="#ffb731" strokeWidth="5"/>}
    <g className={s.confetti} fill="none" strokeWidth="6">
      <path d="M18 50 5 45M75 22 71 11M139 19 148 8M212 88 221 78M200 168 214 171" stroke="#ffc944"/>
      <path d="M20 96 11 97M100 6 108 15M204 46 218 38M23 163 11 168" stroke={hero.trim}/>
    </g>
  </svg>;
}

const reactions = Object.keys(moods) as MascotMood[];

export default function Warriors() {
  const [mood, choose] = useState<MascotMood>("idle");
  return <>
    <div className={s.switches} role="group" aria-label="Warrior reaction">
      {reactions.map(key => (
        <button key={key} aria-pressed={key === mood} onClick={() => choose(key)}>{moods[key]}</button>
      ))}
    </div>
    <div className={s.warriors}>
      {heroes.map((hero, index) => (
        <figure key={hero.name} style={{ "--accent-metal": hero.light } as React.CSSProperties}>
          <Warrior mood={mood} hero={hero} />
          <figcaption>
            <b>2{"ABCDEF"[index]}</b>
            <strong>{hero.name}</strong>
            <span>{hero.home}{hero.weapon && hero.name !== "War Fan" && ` · ${hero.weapon}`}</span>
            <p>{hero.story}</p>
          </figcaption>
        </figure>
      ))}
    </div>
  </>;
}
