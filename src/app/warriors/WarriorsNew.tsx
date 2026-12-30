"use client";

import { useId, useState } from "react";
import type { MascotMood } from "../components/ToTMascot";
import s from "./Gallery.module.css";
import motionStyles from "./Warriors.module.css";

const moods = {
  idle: "Idle", thinking: "Thinking", good: "Good", great: "Great",
  brilliant: "Brilliant", alert: "Alert", celebration: "Celebration", checkmate: "Checkmate",
} satisfies Record<MascotMood, string>;

export const warriors = [
  ["The Eternal Pawn", "Sunspire", "Broadsword", "A palace page who swore to reach the eighth rank.", "#fff39a", "#f9b530", "#a34517", "#cf3048"],
  ["Ember Fox", "Cinderwood", "Flame sickle", "A forest scout who strikes from the long diagonal.", "#ffd38c", "#ff732e", "#a52b27", "#16b9a4"],
  ["Frostwing", "Glacier Pass", "Ice trident", "An owl who guards the last crossing into the north.", "#eefeff", "#79dbff", "#4266b0", "#9464ee"],
  ["Iron Rook", "Basalt Foundry", "Warhammer", "A gatekeeper forged from the hinges of a fallen fortress.", "#ddeaff", "#879aba", "#394264", "#ff6b31"],
  ["Jade Ronin", "Reed Isles", "Katana", "A masterless duelist who learned forks from a river splitting in two.", "#acffdd", "#33c6a3", "#11515c", "#ffc04b"],
] as const;

const poses = [
  { x: 109, y: 105, grip: [166, 155], angle: 15, tilt: -7 },
  { x: 117, y: 115, grip: [176, 164], angle: 21, tilt: 9 },
  { x: 108, y: 93, grip: [168, 141], angle: 11, tilt: -9 },
  { x: 104, y: 96, grip: [184, 152], angle: 8, tilt: 6 },
  { x: 107, y: 101, grip: [166, 161], angle: 24, tilt: -11 },
] as const;

const ink = "#18182f", gold = "#ffd461", ivory = "#fff6d9";
const sides = [-1, 1];

function Face({ index, mood }: { index: number; mood: MascotMood }) {
  const glow = mood === "brilliant" ? "#50ffff" : [ivory, "#ffe755", "#97faff", "#ff9863", "#90ffca"][index];
  const smile = mood === "great" || mood === "celebration";
  const mouths = [
    "M-6 13Q1 10 6 13", "M-8 11Q0 17 8 9L5 16 3 13",
    "M-5 10L0 17 5 10Z", "M-9 14L-6 11H7L9 14", "M-7 13L5 11",
  ];
  return <g fill={glow} stroke="none">
    <g className="wb-eyes">
      {sides.map(side => <g key={side} transform={`translate(${side * (index === 3 ? 19 : 16)} 0) scale(${side} 1)`}>
        {mood === "brilliant" ?
          <path fillRule="evenodd" style={{filter:"drop-shadow(0 0 3px #00ffff)"}} d="M-7-11H-1L-2 2H-6ZM1-11H7L6 2H2ZM-6 5H-2V9H-6ZM2 5H6V9H2Z"/> :
          smile ? <path d="M-8 2Q0-12 8 2" stroke={glow} fill="none" strokeWidth="4.5"/> :
          mood === "alert" ? <path d="M-8 0Q0 8 8 3" fill="none" stroke={glow} strokeWidth="3.5"/> :
          mood === "thinking" ? <ellipse cx={side * -3} cy="-3" rx="4.5" ry={side === 1 ? 6 : 3}/> :
          mood === "good" && side === 1 ? <path d="M6-5L-6 0 6 3" stroke={glow} strokeWidth="3"/> :
          <path d={mood === "checkmate" ? (side === 1 ? "M-10 1L11-5Q9 8-10 3Z" : "M-9-1L9-3Q5 7-9 2Z") :
            ["M-9 0L9-7Q10 11-9 3Z","M-10 1L12-9 7 3Q0 9-10 1","M-10-2L9-8Q10 9-5 5Z","M-12-2L12-7 9 4H-8Z","M-10 1L11-7 6 3-6 4Z"][index]}/>}
      </g>)}
    </g>
    {mood === "celebration" ? <path fill="#ff8b89" d="M-9 9H9Q0 27-9 9"/> :
      <path stroke={glow} strokeWidth="2.8" fill={index === 2 && mood === "idle" ? gold : "none"}
        d={mood === "thinking" ? "M-4 13H4" : mood === "alert" ? "M-7 15Q0 8 7 15" :
          mood === "checkmate" ? "M-8 12Q5 17 10 9M9 9H12" :
          mood === "idle" ? mouths[index] : "M-7 10Q0 17 8 10"}/>}
  </g>;
}

type Art = { index: number; metal: string; trim: string };

export function Head({index, metal, trim}: Art) {
  const [, , , , light, mid, shade, color] = warriors[index];
  const dark = `var(--bronze, ${shade})`, accent = `var(--gilt, ${color})`;
  return <g fill={metal}>
    {index === 0 && <>
      <circle cy="-6" r="49"/>
      <path d="M-43 16Q0 36 43 16L47 27Q0 49-47 27Z" fill={trim}/>
      <path d="M-36-28Q-28-42-11-45" fill="none" stroke={ivory} strokeWidth="6"/>
      <path d="M-36-15Q-21-20 0-12Q21-20 36-15Q40 23 0 23Q-40 23-36-15" fill={ink}/>
      <path fill={accent} d="M0-40L9-29 0-18-9-29Z"/>
    </>}
    {index === 1 && <>
      <path d="M-47-4L-55-67Q-32-61-17-38L6-48 2-38 22-45 19-35Q38-62 55-67L47-4 57 1 43 8 50 13 0 35-50 13-43 8-57 1Z"/>
      {sides.map(k=><g key={k} transform={`scale(${k} 1)`}>
        <path fill={dark} d="M30-32L48-55 42-16Z"/>
        <path fill={ivory} d="M2 26L49-8 45 2 54 2 37 12 43 13 0 32" stroke="none"/>
        <path d="M12-20L32-29 25-20Z" fill={ivory} stroke="none"/>
      </g>)}
      <path fill={ink} d="M-39-16L0-7 39-16 33 4 0 22-33 4Z"/>
      <path d="M-4 5H4L0 8Z" fill={light} stroke="none"/>
    </>}
    {index === 2 && <>
      <path d="M-46-6L-59-49-29-33Q0-47 29-33L59-49 46-6Q53 25 0 39Q-53 25-46-6"/>
      {sides.map(k=><g key={k} transform={`scale(${k} 1)`}>
        <circle cx="19" r="24" fill={light}/>
        <circle cx="19" r="18" fill={ink}/>
        <path fill={trim} d="M0-7L45-24 32-10 0 0Z"/>
      </g>)}
      <path fill={gold} d="M0-15L9-3 0 8-9-3Z"/>
      <path fill={accent} d="M0-36L7-26 0-16-7-26Z"/>
      <path fill={ink} d="M-12 8H12L0 24Z"/>
    </>}
    {index === 3 && <>
      <path d="M-55-8V-53H-33V-39H-13V-57H13V-39H33V-53H55V-8L48 0V25L0 35-48 25V0Z"/>
      <path fill={dark} d="M-55-29H55V-17H-55Z"/>
      <path fill={ink} d="M-41-11H41L35 14 0 23-35 14Z"/>
      <path d="M-43-23H-42M42-23H43M-24-23H-23M23-23H24" stroke={light} strokeWidth="5"/>
      <path fill={accent} d="M-10-29H10L0-14Z"/>
    </>}
    {index === 4 && <>
      <path d="M-39-20L-49 25 0 38 49 25 39-20Z" fill={dark}/>
      <path fill={ink} d="M-36-16H36L30 17 0 26-30 17Z"/>
      <path fill={trim} d="M-66-10Q-44-30-4-55H6L66-10Q0-15-66-10"/>
      <path d="M-4-47L-37-19M0-44L-14-19M6-46L30-19M15-42L46-17" fill="none" stroke="#ad6327" strokeWidth="2"/>
      <path d="M-65-10Q0-21 65-10L56-4Q0-12-56-4Z" fill={`var(--ivory, ${mid})`}/>
      <path d="M-12-20L0-34 12-20 0-9Z" fill={dark}/><circle cy="-21" r="4" fill={accent}/>
      <path d="M42-6V12L36 26H49L45 12V-6" fill="#ed6251"/>
    </>}
  </g>;
}
export function Body({index, metal, trim}: Art) {
  const [, , , , light, , shade, color] = warriors[index];
  const dark = `var(--bronze, ${shade})`, accent = `var(--gilt, ${color})`;
  switch(index) {
    case 0: return <g fill={metal}>
      <path fill={accent} d="M80 121Q36 125 17 193L48 180 42 201 111 177 174 197 148 134Z"/>
      <path d="M85 133H133Q129 162 149 181H69Q89 162 85 133"/>
      <path d="M68 177Q109 185 150 177L158 191H60Z"/>
      <rect x="56" y="190" width="106" height="14" rx="7" fill={trim}/>
      <path fill={accent} d="M63 129Q109 145 155 129L148 142 109 156 70 142Z"/>
      <g className="wb-off">
        <path fill={trim} d="M26 147L58 135 90 147Q90 184 58 196Q26 184 26 147"/>
        <path fill={accent} d="M34 152L58 143 82 152Q79 177 58 187Q37 177 34 152"/>
        <path fill={ivory} stroke="none" d="M54 163A7 7 0 1 1 62 163L68 175H48Z"/>
      </g>
    </g>;
    case 1: return <g fill={metal}>
      <path d="M92 170C31 196 5 145 26 78Q32 106 57 106L52 96Q85 116 77 148Z"/>
      <path fill={ivory} d="M26 78Q32 106 57 106L52 96Q76 113 76 127L55 119 59 136 41 126 35 143 20 126Q17 103 26 78"/>
      <path fill={ink} d="M86 156L131 144 166 183 184 191 181 199H147L121 175 81 201H42Q44 188 62 186Z"/>
      <path d="M96 135L142 142 129 170 75 184Z"/>
      <path fill={ivory} d="M107 147L122 162 129 150Z"/>
      <path fill={accent} d="M90 136L49 124 67 142 45 149 90 155 136 148 156 131 114 142Z"/>
      <g className="wb-off"><path d="M98 151L72 186 52 184 76 149Z"/><path fill={dark} d="M58 174L78 181 69 195H42L45 184Z"/></g>
      <path d="M140 182L157 174M69 184L83 193" stroke={accent} strokeWidth="6"/>
    </g>;
    case 2: return <g fill={metal}>
      <path d="M87 155L73 194 99 183 108 201 117 183 143 194 128 155Z" fill={dark}/>
      <ellipse cx="108" cy="143" rx="38" ry="36"/>
      <path d="M88 144L108 155 128 144M97 159L108 166 119 159" fill="none" stroke={light}/>
      <g className="wb-off">
        <path d="M88 131Q42 123 15 92Q11 119 38 139L21 135Q32 161 59 159L43 169Q77 174 88 131"/>
        <path d="M31 118L61 139M44 143L63 149" fill="none" stroke={light} strokeWidth="4"/>
      </g>
      <path fill={accent} d="M67 117L108 128 149 117 140 134 108 146 76 134Z"/>
      <path fill={trim} d="M108 123L119 134 108 146 97 134ZM80 171Q86 162 99 171L97 183 90 177 84 183ZM117 171Q130 162 136 171L132 183 126 177 119 183Z"/>
    </g>;
    case 3: return <g fill={metal}>
      {[52,113].map(x=><g key={x} transform={`translate(${x} 0)`}>
        <rect y="165" width="45" height="33" rx="6" fill={dark}/>
        <path d="M0 183H44L50 192V204H-6V192Z"/>
        <path d="M0 196H44" stroke={dark}/>
      </g>)}
      <path d="M43 117H165L150 177 104 186 58 177Z"/>
      <path fill={dark} d="M53 130L104 141 155 130 140 162 104 174 68 162Z"/>
      <path fill={accent} d="M82 142L104 151 126 142 104 168Z"/>
      <g className="wb-off">
        <rect x="23" y="126" width="42" height="51" rx="12" fill={dark}/>
        <path d="M16 147L23 113 60 106 75 133 47 149Z"/>
        <rect x="17" y="153" width="52" height="36" rx="8"/>
        <path d="M30 173V188M43 173V188M56 173V188"/>
        <path d="M27 133L55 124" stroke={accent} strokeWidth="6"/>
      </g>
      <path d="M141 114L173 110 187 132 150 145Z"/>
    </g>;
    default: return <g fill={metal}>
      <g className={motionStyles.ribbon} fill="#ed5148">
        <path d="M103 133Q65 106 9 135L32 136 15 153Q48 133 64 146L38 170 87 155Z"/>
        <path d="M85 136Q67 125 39 134M70 147 58 157" stroke="#ff9c73" fill="none"/>
      </g>
      <path fill={ink} d="M74 169H140L160 200H115L106 178 96 201H51Z"/>
      <path d="M83 123H133L128 158H83Z"/>
      <g className={motionStyles.robe}>
        <path d="M83 155H128L161 184 114 192 102 169 87 190 51 181Z"/>
        <path d="M63 174L86 179M128 181L146 177" stroke={light}/>
      </g>
      <path fill={dark} d="M84 126L112 157 138 125 124 123 112 141 98 123Z"/>
      <path d="M73 155H139V165H73Z" fill={trim}/>
      {[-1, 1].map(side => <g key={side} transform={`translate(106 0) scale(${side} 1) translate(-106 0)`}>
        <g className={motionStyles.roninArm}>
          <path d="M80 128Q51 126 39 167L73 179 91 140Z" fill={dark}/>
          <path d="M47 153L75 165" stroke={accent} strokeWidth="5"/>
          <g className={motionStyles.roninHand}>
            <rect x="66" y="143" width="26" height="23" rx="10"/>
            <path d="M82 150H91M83 157H91" stroke={dark} strokeWidth="2.4"/>
          </g>
        </g>
      </g>)}
    </g>;
  }
}

export function Weapon({index, metal, trim}: Art) {
  return <g fill={trim}>
    <path d="M0 24V-30" strokeWidth="11"/><path d="M0 24V-30" stroke="#a35236" strokeWidth="5"/>
    <circle cy="23" r="5"/>
    {index === 0 && <>
      <path fill="#fffce4" d="M-10-22V-78L0-96 10-78V-22Z"/>
      <path fill="#8eabc9" stroke="none" d="M0-89L8-77V-24H0Z"/>
      <path d="M-21-30L0-24 21-30 16-17 0-21-16-17Z"/>
      <circle cy="-23" r="6" fill="#e44454"/>
    </>}
    {index === 1 && <>
      <path fill={metal} d="M-6-16Q-19-59 8-85L5-72Q30-68 28-35Q13-60 4-42L5-16Z"/>
      <path d="M0-24Q-6-57 6-62" fill="none" stroke="#ffef85" strokeWidth="4"/>
      <path d="M-12-21H13L7-13H-7Z"/>
    </>}
    {index === 2 && <>
      <path d="M-4-19V-57L-19-68-21-91-10-78-13-73-4-67V-86L-9-88 0-109 9-88 4-86V-67L13-73 10-78 21-91 19-68 4-57V-19Z" fill={metal}/>
      <path d="M0-74L8-62 0-50-8-62Z" fill="#c4ffff"/>
    </>}
    {index === 3 && <>
      <rect x="-6" y="-61" width="12" height="45" fill={metal}/>
      <path d="M-31-79H27L32-71V-49L27-43H-31Z" fill={metal}/>
      <path d="M-31-80H-19V-42H-31ZM18-80H29V-42H18Z" fill="#454968"/>
      <path d="M0-74L12-61 0-48-12-61Z" fill="#ff702b"/>
      <path d="M-5-61H5" stroke={ivory}/>
    </>}
    {index === 4 && <>
      <path fill="#e3fff9" d="M-5-22Q-6-74-21-107Q1-91 5-22Z"/>
      <path d="M0-27Q-2-65-12-89" stroke="#549baf" fill="none" strokeWidth="2"/>
      <ellipse cy="-22" rx="15" ry="5"/>
      <path d="M0 23Q-15 25-18 40L-8 35Z" fill="#ed6251"/>
    </>}
  </g>;
}
function Glory({ aura, trim }: { aura: string; trim: string }) {
  return <g className="wb-glory" stroke="none">
    <circle cx="112" cy="115" r="114" fill={aura}/>
    <circle cx="112" cy="115" r="89" fill="none" stroke="#ffdc64" strokeWidth="2"/>
    {sides.map(side=><g key={side} transform={`translate(110 141) scale(${side} 1)`} fill={trim} stroke="#b77016" strokeWidth="1.6">
      <path d="M27 10C17-59 71-66 104-122Q110-79 73-51L106-75Q104-40 71-28L102-39Q94-11 63-8L88-6Q72 14 27 10Z"/>
      <path d="M37 0Q40-44 89-84M44-4L87-51M49 0L81-22" stroke="#fff7ac" fill="none" strokeWidth="4"/>
    </g>)}
  </g>;
}

export function Warrior({ index, mood }: { index: number; mood: MascotMood }) {
  const id = useId().replace(/:/g,"");
  const [name, , weapon, , light, mid, dark] = warriors[index];
  const {x,y,grip:[gx,gy],angle,tilt} = poses[index];
  const art = { index, metal: `url(#${id}m)`, trim: `url(#${id}t)` };
  const raised = mood === "great" || mood === "celebration";
  const low = mood === "alert";
  const mate = mood === "checkmate";
  const handY = gy + (raised ? (index === 2 ? -20 : -35) : low ? 10 : mate ? -6 : 0);
  const rotation = raised ? 6 : low ? 121 : mate ? 31 : angle;
  const headAngle = low ? 13 : mate ? tilt : mood === "thinking" ? -8 : index === 1 ? -5 : 0;
  return <svg data-art="" data-mood={mood} data-buddy={index} className="wb-art"
    viewBox="0 0 240 224" role="img" aria-label={`${name}, ${weapon}, ${moods[mood]}`}
    stroke={ink} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      {[[light,mid,dark],["#fffdb5","#ffcb42","#ce6412"]].map(([a,b,c],i)=>
        <linearGradient key={i} id={id+(i?"t":"m")} x2=".38" y2="1">
          <stop stopColor={a}/><stop offset=".46" stopColor={b}/><stop offset="1" stopColor={c}/>
        </linearGradient>)}
      <radialGradient id={id+"a"}><stop stopColor="#ffffbd"/><stop offset=".72" stopColor="#ffcc25" stopOpacity=".72"/><stop offset="1" stopColor="#ffc928" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="111" cy="204" rx={index===2?39:75} ry="7" fill={ink} opacity=".2" stroke="none"/>
    <g key={mood} className="wb-body">
      {mood==="brilliant" && <Glory aura={`url(#${id}a)`} trim={art.trim}/>}
      <Body {...art}/>
      <path d={`M${gx-32} ${gy-12}L${gx} ${handY}`} strokeWidth="22"/>
      <path d={`M${gx-32} ${gy-12}L${gx} ${handY}`} stroke={dark} strokeWidth="15"/>
      <g transform={`translate(${x} ${y+(low?15:mate?-5:0)}) rotate(${headAngle})`}>
        <g className="wb-head">
          <Head {...art}/>
          <g transform={low?"translate(0 4) scale(1 .84)":undefined}><Face mood={mood} index={index}/></g>
          {mate && <g transform={`translate(0 ${[-46,-36,-35,-50,-46][index]}) rotate(10)`}>
            <path fill={art.trim} d="M-21 4L-27-20-10-10 0-28 10-10 27-20 21 4Z"/>
            <path d="M-19-2H19" stroke="#fff7b1"/><circle cy="-8" r="4" fill="#ee5655"/>
          </g>}
        </g>
      </g>
      <g transform={`translate(${gx} ${handY}) rotate(${rotation}) scale(${low ? .58 : mate ? .88 : raised && index === 2 ? .95 : 1})`}>
        <g className="wb-tool"><Weapon {...art}/></g>
      </g>
      <g transform={`translate(${gx} ${handY})`} fill={art.metal}>
        {index===3?<rect x="-16" y="-14" width="32" height="28" rx="6"/>:<circle r="13"/>}
        <path d="M-8-3H2M-8 3H0" stroke={dark} strokeWidth="2.5"/>
      </g>
      {mood==="thinking" && <text x="19" y="58" fontSize="47" fontWeight="900" fill={gold} paintOrder="stroke">?</text>}
      {low && <path d="M23 45V64M34 40V60M45 46V59" stroke="#8c92bf" strokeWidth="5"/>}
      {(raised || mood==="brilliant" || mate) && [ [34,65],[137,27],[207,144],[28,178] ].map(([a,b])=>
        <path key={a} transform={`translate(${a} ${b})`} fill={gold} strokeWidth="1.2" d="M0-13L3-3 11 0 3 3 0 13-3 3-11 0-3-3Z"/>)}
      {mood==="celebration" && <path d="M18 98L9 88M58 28L51 16M89 26L95 15M163 39L171 28M211 87L222 82M199 178L207 186" stroke={mid} strokeWidth="6"/>}
    </g>
  </svg>;
}

const motion = `
.wb-art{display:block;width:100%;height:auto;overflow:visible}
.wb-art .wb-body{transform-origin:110px 200px}
.wb-art .wb-tool,.wb-art .wb-eyes,.wb-art .wb-head{transform-origin:0 0}
.wb-art[data-mood=idle] .wb-eyes{animation:wb-blink 4.1s infinite}
.wb-art[data-mood=idle] .wb-tool{animation:wb-drill 5s ease-in-out infinite}
.wb-art[data-buddy="1"] :is(.wb-tool,.wb-eyes){animation-delay:-1s}
.wb-art[data-buddy="2"] :is(.wb-tool,.wb-eyes){animation-delay:-2s}
.wb-art[data-buddy="3"] :is(.wb-tool,.wb-eyes){animation-delay:-3s}
.wb-art[data-buddy="4"] :is(.wb-tool,.wb-eyes){animation-delay:-4s}
.wb-art[data-buddy="1"]{--wind:-18deg;--cut:32deg}
.wb-art[data-buddy="2"]{--wind:16deg;--cut:-19deg}
.wb-art[data-buddy="3"]{--wind:-12deg;--cut:32deg}
.wb-art[data-buddy="4"]{--wind:-26deg;--cut:23deg}
.wb-art[data-mood=good] .wb-tool{animation:wb-shake .43s ease-in-out infinite}
.wb-art[data-mood=great] .wb-body,.wb-art[data-mood=celebration] .wb-body{animation:wb-hop .85s ease-in-out infinite}
.wb-art[data-mood=great] .wb-tool,.wb-art[data-mood=celebration] .wb-tool{animation:wb-wave .85s ease-in-out infinite}
.wb-art[data-mood=celebration] .wb-off{transform:translate(-4px,-20px)}
.wb-art[data-mood=thinking] .wb-head{animation:wb-ponder 2s ease-in-out infinite}
.wb-art[data-mood=alert] .wb-head{animation:wb-bow .55s ease-out}
.wb-art[data-mood=checkmate] .wb-body{animation:wb-strut .55s ease-out}
.wb-art .wb-glory{transform-origin:110px 133px;animation:wb-shine 1.6s ease-in-out infinite}
@keyframes wb-blink{0%,42%,46%,100%{transform:scaleY(1)}44%{transform:scaleY(.06)}}
@keyframes wb-drill{0%,64%,96%,100%{transform:rotate(0)}72%,86%{transform:rotate(var(--wind,-16deg))}77%,91%{transform:rotate(var(--cut,30deg))}}
@keyframes wb-shake{25%{transform:rotate(-8deg)}75%{transform:rotate(8deg)}}
@keyframes wb-wave{50%{transform:rotate(13deg)}}
@keyframes wb-hop{45%{transform:translateY(-10px)}85%{transform:scale(1.02,.96)}}
@keyframes wb-ponder{50%{transform:rotate(6deg)}}
@keyframes wb-bow{from{transform:translateY(-15px) rotate(-13deg)}}
@keyframes wb-strut{from{transform:scale(.92) rotate(-5deg)}62%{transform:scale(1.04) rotate(2deg)}}
@keyframes wb-shine{50%{transform:scale(1.05);opacity:.8}}
@media(prefers-reduced-motion:reduce){.wb-art *{animation:none!important}}
`;

export default function Warriors() {
  const [mood, choose] = useState<MascotMood>("idle");
  return <>
    <style>{motion}</style>
    <div className={s.switches} role="group" aria-label="Warrior reaction">
      {(Object.keys(moods) as MascotMood[]).map(key =>
        <button type="button" key={key} aria-pressed={key===mood} onClick={()=>choose(key)}>{moods[key]}</button>)}
    </div>
    <div className={s.warriors}>
      {warriors.map(([name, origin, weapon, story], index) =>
        <figure key={name}>
          <Warrior mood={mood} index={index}/>
          <figcaption><b>2{"ABCDE"[index]}</b><strong>{name}</strong>
            <p>{origin} · {weapon}</p><p>{story}</p>
          </figcaption>
        </figure>)}
    </div>
  </>;
}
