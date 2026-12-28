"use client";

import { useState } from "react";
import { PuzzleHouseArt, states, type Status } from "@/app/components/puzzles/PuzzleHouseArt";
import { chapters, levels } from "@/app/components/puzzles/village";

const defaultJourney: Status[] = [
  "Completed",
  "Completed",
  "Continue",
  "Locked",
  "Locked",
  "Locked",
];

function Chapter({
  number,
  title,
  offset,
  count = 6,
}: {
  number: string;
  title: string;
  offset: number;
  count?: number;
}) {
  const initial: Status[] = Array.from({ length: count }, (_, i) =>
    count === 1 ? "Continue" : (defaultJourney[i] ?? "Locked"),
  );
  const [progress, setProgress] = useState(initial);
  return (
    <section aria-labelledby={"chapter-" + number}>
      {" "}
      <header>
        <small>Practice &nbsp; / &nbsp; Chapter {number}</small>
        <h2 className="realm" id={"chapter-" + number}>
          {title}
        </h2>
        <p>
          {count === 1
            ? "Complete the final puzzle to raise the golden king. Preview each state below."
            : count === 7
              ? "Preview all seven houses together, or tap a status beneath a house to change it individually."
              : "Preview all six houses together, or tap a status beneath a house to change it individually."}
        </p>
      </header>
      <nav aria-label={"Chapter " + number + " preview"}>
        {(["Journey", ...states] as const)
          .filter((s) => count !== 1 || s !== "Journey")
          .map((s) => (
            <button
              key={s}
              aria-pressed={progress.every(
                (v, i) => v === (s === "Journey" ? initial[i] : s),
              )}
              onClick={() =>
                setProgress(s === "Journey" ? initial : initial.map(() => s))
              }
            >
              {s}
            </button>
          ))}
      </nav>
      <div className="houses">
        {levels
          .slice(offset, offset + initial.length)
          .map(({ name, lore }, i) => {
            const status = progress[i],
              next = states[(states.indexOf(status) + 1) % states.length];
            return (
              <article key={name}>
                <PuzzleHouseArt index={offset + i} status={status} />
                <small>House {String(offset + i + 1).padStart(2, "0")}</small>
                <h3>{name}</h3>
                <p>{lore}</p>
                <button
                  style={
                    {
                      "--dot":
                        status === "Completed"
                          ? "#23bc90"
                          : status === "Continue"
                            ? "#f69b29"
                            : "#9691a3",
                    } as React.CSSProperties
                  }
                  aria-label={name + ", " + status + ". Preview " + next}
                  onClick={() =>
                    setProgress((prev) =>
                      prev.map((v, j) => (j === i ? next : v)),
                    )
                  }
                >
                  {status}
                </button>
              </article>
            );
          })}
      </div>
    </section>
  );
}
export default function TestPage() {
  return (
    <main className="mortal">
      <style>{`
.mortal{max-width:960px;margin:auto;padding:42px 18px;text-align:center;color:inherit;font-family:inherit}
.mortal *{box-sizing:border-box}
.mortal header small,.mortal article small{font:bold 11px/1.4 system-ui;letter-spacing:.18em;text-transform:uppercase;opacity:.7}
.mortal .realm,.mortal h3{font-family:Georgia,serif;font-weight:500;line-height:1.1;text-wrap:balance}
.mortal .realm{font-size:clamp(34px,5vw,54px);margin:9px 0 14px}
.mortal h3{font-size:22px;margin:6px 0 10px}
.mortal p{font-size:14px;line-height:1.55;margin:0 auto;max-width:32ch;opacity:.76}
.mortal header p{max-width:56ch}
.mortal nav{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:22px auto}
.mortal button{color:inherit;font:600 13px system-ui;border:1px solid color-mix(in srgb,currentColor 22%,transparent);border-radius:100px;padding:9px 14px;background:transparent;cursor:pointer}
.mortal button:hover,.mortal button[aria-pressed=true]{color:#22162d;background:#fbd487}
.mortal section+section{margin-top:48px}
.mortal .houses{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,253px),1fr));gap:12px 20px}
.mortal article{padding:20px 6px 26px;border-top:1px solid color-mix(in srgb,currentColor 18%,transparent);display:flex;align-items:center;flex-direction:column}
.mortal article button{display:flex;align-items:center;gap:7px;margin-top:17px}
.mortal article p{flex:1}
.mortal article svg{margin:0 auto 14px}
.mortal article button:before{content:"";width:8px;height:8px;border-radius:100%;background:var(--dot)}
.mortal [aria-labelledby="chapter-IV"] article:last-child,.mortal [aria-labelledby="chapter-V"] article:only-child{grid-column:1/-1;justify-self:center;width:min(100%,300px)}
      `}</style>
      {chapters.map(({ number, title, first, last }) => (
        <Chapter key={number} number={number} title={title} offset={first - 1} count={last - first + 1} />
      ))}
    </main>
  );
}
