export const reactions = ["Neutral", "Happy", "Angry", "Shocked", "Thinking", "Scary", "Sad", "Victory"] as const;
export type Reaction = typeof reactions[number];
export function portraitUrl(id: string, source: string, mood: Reaction) {
  return mood === "Neutral" ? "/reef/" + id + ".svg" :
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(reactionSVG(id, source, mood));
}
type Emotion = Exclude<Reaction, "Neutral">;

// Coordinates are local to the head group of each 400 × 400 portrait.
type Rig = {
  eye: [number, number, number, number]; // centre, spacing from centre, scale
  mouth: [number, number, number];
  pivot: string;
  gesture: string;
  second?: string;
  extra: string;
  tempo: number;
};
const rigs: Record<string, Rig> = {
  flowjo: { eye: [202,173,63,.91], mouth: [201,222,.78], pivot: "200px 193px",
    gesture: "scale(1.02,.79)", extra: "rotate(-11deg)", tempo: 2 },
  inkadori: { eye: [200,157,52,1.1], mouth: [200,203,1], pivot: "200px 233px",
    gesture: "translate(-6px,-23px) rotate(6deg)", second: "translate(5px,-20px) rotate(-9deg)", extra: "scale(1.04,.88)", tempo: 1.4 },
  fushigill: { eye: [192,195,54,1], mouth: [191,235,.84], pivot: "196px 167px",
    gesture: "rotate(-14deg)", second: "translate(-11px,9px)", extra: "rotate(9deg)", tempo: 2.5 },
  clawgisaki: { eye: [193,196,46,.92], mouth: [195,233,.77], pivot: "186px 212px",
    gesture: "rotate(15deg)", second: "rotate(-13deg)", extra: "scale(1.06,.93)", tempo: 1.65 },
  spikuna: { eye: [200,211,52,.91], mouth: [200,259,1.16], pivot: "200px 204px",
    gesture: "scale(1.07,.82)", second: "scale(.9,.83)", extra: "scale(.8,.92)", tempo: 2.2 },
};

const eyes: Record<Emotion,string> = {
  Happy: '<path d="M-23 6Q0-28 23 6" fill="none" stroke-width="9"/>',
  Angry: '<path d="M-27-14L25 5Q-16 32-27-14Z" fill="#ffe7a6"/><path d="M-30-19L26 2" stroke-width="9"/><circle cx="1" cy="4" r="6" fill="#ff3346" stroke-width="3"/>',
  Shocked: '<circle r="21" fill="#fff9e6"/><circle r="6" fill="#0b1129"/><path d="M-19-25Q0-39 17-27" fill="none" stroke-width="4"/>',
  Thinking: '<path d="M-22-6H21Q16 27-15 13Z" fill="#f8fff9"/><circle cx="8" cy="3" r="6" fill="#0b1129"/><path d="M-23-16L20-22"/>',
  Scary: '<path d="M-30-9Q0-15 28 1Q-9 30-30-9" fill="#180b27"/><path d="M-22-5L20 1Q-10 16-22-5Z" fill="#ff2556" stroke="none"/><path d="M0-8L3 2L0 13L-3 2Z" fill="#ffed97" stroke="none"/>',
  Sad: '<path d="M-22 0Q0 11 21-11M-22-13L15-24" fill="none"/><path class="tear" d="M-13 3Q-32 28-13 29Q3 27-13 3" fill="#79e9ff" stroke-width="3"/>',
  Victory: '<path d="M0-25L7-7L25 0L7 7L0 25L-7 7L-25 0L-7-7Z" fill="#ffdc50"/>',
};
const mouths: Record<Emotion,string> = {
  Happy: '<path d="M-30-10Q0 0 30-10Q19 23 0 22Q-22 21-30-10Z" fill="#592343"/><path d="M-13 12Q0 2 13 12Q0 25-13 12" fill="#ff8582" stroke="none"/>',
  Angry: '<path d="M-32 7Q-20-22 22-9L32 8Z" fill="white"/><path d="M-20 0H24" stroke-width="3"/>',
  Shocked: '<ellipse rx="15" ry="19" fill="#571b3d"/><path d="M-7 10Q0 3 7 10" stroke="#ff908d" fill="none"/>',
  Thinking: '<path d="M-20 4Q0-6 25 1" fill="none"/>',
  Scary: '<path d="M-37-11Q0 0 37-11Q0 38-37-11Z" fill="#fff"/><path d="M-24-4L-15 6L-7-2L0 9L8-2L16 6L24-4" fill="none" stroke-width="3"/>',
  Sad: '<path d="M-23 7Q0-14 23 7" fill="none"/>',
  Victory: '<path d="M-35-6Q0 4 35-14Q10 33-35-6Z" fill="#fffdf3"/>',
};
const accents: Record<Emotion,string> = {
  Happy: '<path d="M322 92C256 51 312 21 322 49C343 17 382 57 322 92Z" fill="#ff658d"/>',
  Angry: '<path d="M291 36Q300 61 276 60M313 36Q303 60 329 61M275 81Q300 73 292 103M330 82Q304 73 312 103" stroke="#ff4c42" fill="none" stroke-width="10"/>',
  Shocked: '<path d="M314 71L310 16L333 21ZM337 82L357 33L376 51Z" fill="#ffdc50"/>',
  Thinking: '<g fill="#efffff" stroke-width="4"><circle cx="277" cy="93" r="6"/><circle cx="301" cy="69" r="10"/><circle cx="339" cy="39" r="19"/></g>',
  Scary: '<path d="M60 58L73 121M82 48L94 100M104 56L114 89" stroke="#9871eb" stroke-width="9"/>',
  Sad: '<path d="M96 35L84 66M119 30L104 82M145 36L125 94" stroke="#82d4ff" stroke-width="9"/>',
  Victory: '<path d="M141 54L127 13L166 32L193 2L222 32L261 13L247 54Z" fill="#ffce42"/><use href="#spark" transform="translate(51 114)"/><use href="#spark" transform="translate(341 255)"/>',
};

function expression(id: string, rig: Rig, mood: Emotion) {
  const [x,y,dx,s] = rig.eye;
  const [mx,my,scale] = rig.mouth;
  const pair = (height: number, size: number) => [-1,1].map(side =>
    `<g transform="translate(${x+side*dx} ${height}) scale(${-side*size} ${size})">${eyes[mood]}</g>`
  ).join("");
  const lens = id === "flowjo" && mood !== "Scary";
  return `<g stroke-width="5">
    <g stroke="${lens ? "#74f8ff" : "#0b1129"}">${pair(y,s)}${id === "spikuna" ? pair(174,.55) : ""}</g>
    <g transform="translate(${mx} ${my}) scale(${scale})"><g class="mouth">${mouths[mood]}</g></g>
  </g>`;
}

const movement: Record<Emotion,string> = {
  Happy: "25%,70%{transform:translateY(-14px) rotate(4deg)}50%{transform:rotate(-4deg)}",
  Angry: "16%,32%,48%{transform:translateX(6px) rotate(3deg)}24%,40%,56%{transform:translateX(-6px) rotate(-3deg)}",
  Shocked: "12%{transform:translateY(-17px) scale(1.05)}30%{transform:scale(1.06,.91)}46%{transform:translateY(-7px)}",
  Thinking: "30%,72%{transform:rotate(-9deg) translateY(-3px)}",
  Scary: "18%,32%{transform:scale(.96)}60%,76%{transform:scale(1.08) translateY(3px)}",
  Sad: "50%,72%{transform:translateY(16px) rotate(6deg) scaleY(.95)}",
  Victory: "22%{transform:translateY(-13px) rotate(-7deg)}46%{transform:rotate(8deg)}68%{transform:translateY(-15px) rotate(-5deg)}",
};

// Self-contained SVG so the downloaded file and gallery preview use identical motion.
export function reactionSVG(id: string, source: string, mood: Emotion) {
  const rig = rigs[id];
  const tempo = rig.tempo * (mood === "Angry" ? .73 : mood === "Sad" ? 1.5 : 1);
  const inner = source.indexOf("<g ", source.indexOf("</defs>"));
  const style = `<style>
    .neutral { display:none }
    @media (prefers-reduced-motion:no-preference) {
      .actor { transform-origin:200px 200px; animation:react ${tempo}s ease-in-out infinite }
      .gesture,.extra,.second {transform-origin:${rig.pivot};animation:gesture ${tempo}s ease-in-out infinite}
      .second { animation-name:second; animation-delay:-${tempo*.25}s }
      .extra { animation-name:extra }
      .mark,.mouth { transform-box:fill-box;transform-origin:center;animation:pop ${tempo}s ease-out infinite }
      .mouth { animation-name:talk }
      .tear { animation:drip 1.2s ease-in infinite }
    }
    @keyframes react {${movement[mood]}}
    @keyframes gesture { 35%,65% {transform:${rig.gesture}} }
    @keyframes second { 50% {transform:${rig.second ?? "none"}} }
    @keyframes extra { 45% {transform:${rig.extra}} }
    @keyframes pop {0%,100%{transform:scale(.6);opacity:.25}30%{transform:scale(1.18)}70%{transform:scale(1)}}
    @keyframes talk {30%,54%{transform:scaleY(.67)}42%{transform:scaleY(1.08)}}
    @keyframes drip {0%{opacity:0}30%{opacity:1}100%{transform:translateY(20px);opacity:0}}
  </style>`;
  return source.slice(0,inner).replace('viewBox="0 0 400 400"', 'viewBox="-28 -28 456 456"')
    .replace("</title>", " · " + mood + "</title>") + style +
    '<g class="actor">' + source.slice(inner,source.lastIndexOf("</svg>"))
      .replace('<g id="expression"/>', expression(id,rig,mood)) +
    '</g><g class="mark" stroke="#0b1129" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">' +
    accents[mood] + '</g></svg>';
}
