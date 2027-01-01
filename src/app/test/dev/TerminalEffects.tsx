import {
  Activity, Binary, CodeXml, Cpu, Crosshair, Database,
  FileKey, Fingerprint, GitBranch, Grid2X2, ShieldCheck, SlidersHorizontal,
  Terminal, Workflow, Zap,
} from "lucide-react";
import type { Account } from "./demo";
import fx from "./effects.module.css";

export const terminalIcons = {
  Overview: Terminal,
  "Unlock Manager": FileKey,
  Progression: GitBranch,
  Achievements: ShieldCheck,
  "Animation Playground": Activity,
  "Chess Sandbox": Grid2X2,
  "AI & Buddies": Cpu,
  "Account Simulation": Fingerprint,
  "Feature Flags": SlidersHorizontal,
  "Dev Cosmetics": Binary,
  "Save States": Database,
  "Developer Utilities": CodeXml,
  "Puzzle rating": Crosshair,
  "Daily streak": Zap,
  "Active overrides": Workflow,
};

function infection(origin: HTMLButtonElement | null) {
  const rect = origin?.getBoundingClientRect();
  const size = Math.max(15, Math.ceil(Math.max(innerWidth, innerHeight) / 55));
  const width = Math.ceil(innerWidth / size);
  const height = Math.ceil(innerHeight / size);
  const startX = rect ? Math.floor((rect.left + rect.width / 2) / size) : width - 1;
  const startY = rect ? Math.floor((rect.top + rect.height / 2) / size) : 0;
  const arrival = Array.from({ length: height }, () => Array<number>(width).fill(Infinity));
  // Each newly infected cell spreads to its neighbors after a short random delay.
  const waves = new Map<number, number[][]>();
  waves.set(0, [[Math.max(0, Math.min(width - 1, startX)), Math.max(0, Math.min(height - 1, startY))]]);
  let last = 0;
  for (let tick = 0; tick <= last; tick++) {
    for (const [x, y] of waves.get(tick) ?? []) {
      if (arrival[y]?.[x] !== Infinity) continue;
      arrival[y][x] = tick;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const next = tick + 1 + Math.floor(Math.random() * 7);
        if (!waves.has(next)) waves.set(next, []);
        waves.get(next)?.push([nx, ny]);
        last = Math.max(last, next);
      }
    }
  }
  // Merge horizontal runs to keep each frame's clip path small.
  return Array.from({ length: 31 }, (_, frame) => {
    const cutoff = last * frame / 29;
    let path = "";
    arrival.forEach((row, y) => {
      for (let x = 0; x < width; x++) {
        if (row[x] > cutoff) continue;
        const left = x;
        while (row[x + 1] <= cutoff) x++;
        path += `M${left * size} ${y * size}h${(x - left + 1) * size}v${size}H${left * size}Z`;
      }
    });
    return `path("${path}")`;
  });
}

export function reveal(origin: HTMLButtonElement | null, activate: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    activate();
    return;
  }
  const clipPath = infection(origin);
  const transition = document.startViewTransition(activate);
  transition.ready.then(() => {
    const timing = { duration: 1350, easing: "steps(30, end)" };
    document.documentElement.animate({ opacity: [1, 1] },
      { ...timing, pseudoElement: "::view-transition-old(root)" });
    document.documentElement.animate({
      clipPath, opacity: [1, 1], mixBlendMode: ["normal", "normal"],
      filter: ["brightness(1.8)", "brightness(1.2)", "brightness(1.55)", "brightness(1)"],
      transform: [0, 0, -4, 2, 0, 0, 3, -2, 0, 0, 0].map(x => "translateX(" + x + "px)"),
    }, { ...timing, pseudoElement: "::view-transition-new(root)" });
  }, () => { /* A skipped transition still applies the new theme. */ });
}

const digits = "01E40B1011A700C501D9010F";
export function MatrixBackground() {
  return <div className={fx.matrix} aria-hidden="true">
    {Array.from({ length: 26 }, (_, i) => {
      const offset = i * 7 % digits.length;
      return <span key={i} style={{
        animationDelay: -(i * 4.37) + "s",
        animationDuration: (13 + i * 5 % 11) + "s",
      }}>{digits.slice(offset) + digits.slice(0, offset)}</span>;
    })}
  </div>;
}

export function SignalPanel({ account, page, live }: { account: Account; page: string; live?: boolean }) {
  const lines = [
    ["profile.read", account.rating + " elo"],
    ["village.sync", account.completed + " solved"],
    ["flags.list", account.flags.length + " enabled"],
    ["rewards.diff", Object.keys(account.overrides).length + " overrides"],
    ["inbox.poll", account.unread.length + " unread"],
  ];
  return <div className={fx.signal} aria-hidden="true">
    <div className={fx.shell}>
      <strong><i /> {live ? "VERIFIED SESSION" : "LOCAL SESSION"}</strong>
      <div key={page}>~/{live ? "dev" : "demo"}/{page.toLowerCase().replaceAll(" ", "-")}</div>
      <code>$ <span>watch chessbuddy.json</span></code>
    </div>
    <div className={fx.stream}>
      <div>{[...lines, ...lines].map(([task, result], index) =>
        <div key={index}><b>[ok]</b> {task}<span>{result}</span></div>)}</div>
    </div>
    <div className={fx.spectrum}>
      {Array.from({ length: 40 }, (_, i) => <i key={i} style={{
        height: (15 + (i * 29) % 41) + "px",
        animationDelay: -(i * 0.117) + "s",
        animationDuration: (0.8 + i % 7 / 7) + "s",
      }} />)}
    </div>
    <div className={fx.radar}><i /></div>
  </div>;
}
