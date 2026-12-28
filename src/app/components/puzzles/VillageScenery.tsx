import type { CSSProperties } from "react";
import type { VillageLevel } from "./village";
import styles from "./Village.module.css";

// A distant skyline shared by the map and the miniature scenes on cards.
function Horizon({ landscape }: Pick<VillageLevel, "landscape">) {
  switch (landscape) {
    case "grove":
      return <>
        <path d="M0 126Q90 83 190 138T420 141T600 106V200H0Z" opacity=".32" />
        {[9, 40, 58, 95, 115, 144, 180, 399, 437, 472, 501, 532, 564, 592].map((x, i) =>
          <path key={x} transform={`translate(${x} ${145 + Math.sin(x) * 10}) scale(${0.5 + (i % 3) * .32})`}
            d="M-3 8V-8L-26 -5 -12 -28 -20 -26 -9 -46 -14 -44 0 -73 14 -44 9 -46 20 -26 12 -28 26 -5 3 -8V8Z" />)}
        <path d="M0 132Q72 114 165 148T359 157T600 129V200H0Z" />
      </>;
    case "peaks":
      return <>
        <path d="M0 85 66 33 155 116 203 88 355 158 470 73 492 92 553 26 600 74V200H0Z" opacity=".55" />
        <path d="M29 62 66 33 107 71 64 51 56 65 53 54ZM510 73 553 26 581 55 552 45 545 61 538 49Z" />
        <path d="M0 79 86 134 98 114 235 177H375L490 123 508 135 600 86V200H0Z" />
      </>;
    case "dunes":
      return <>
        <path d="M14 141 120 41 228 141ZM384 152 491 56 584 152Z" opacity=".55" />
        <path d="M120 41 154 132 14 141ZM491 56 519 145 384 152Z" />
        <path d="M0 107Q70 98 236 150T600 97V200H0Z" opacity=".7" />
        <path d="M0 173Q168 111 343 166T600 139V200H0Z" />
      </>;
    case "city":
      return <>
        {Array.from({ length: 24 }, (_, i) => {
          const top = 126 + Math.cos(i * 3.8) * 25 - Math.abs(12 - i) * 4;
          return <g key={i} transform={`translate(${25 * i} ${top})`} opacity={i % 2 ? ".58" : "1"}>
            <path d="M0 145V0H6V-7H10V-25H12V-7H16V0H22V145Z" />
            <path d="M5 8H9M13 8H17M5 15H9M13 15H17M5 22H9" stroke="var(--sky)" strokeWidth="3" />
          </g>;
        })}
        <path d="M0 112H60V147H160V164H428V140H530V121H600V200H0Z" />
      </>;
    case "tide":
      return <>
        <path d="M0 138Q75 116 150 138T300 138T450 138T600 138V200H0Z" opacity=".5" />
        <path d="M75 127H151L136 137H92ZM112 121V52L78 121ZM118 63V121H145ZM0 151Q75 128 150 151T300 151T450 151T600 151V200H0Z" />
        <path d="M38 164H95M130 174H180M466 172H543M517 163H581" stroke="var(--sky)" strokeWidth="3" />
      </>;
    case "stars":
      return <>
        <g fill="none" stroke="currentColor">
          <ellipse cx="101" cy="100" rx="75" ry="15" transform="rotate(-30 101 100)" strokeWidth="4" />
          <path d="M425 75 488 98 522 40 567 60 488 98" strokeWidth="2" />
        </g>
        <circle cx="101" cy="100" r="38" />
        <circle cx="425" cy="75" r="5" /><circle cx="488" cy="98" r="6" />
        <circle cx="522" cy="40" r="4" /><circle cx="567" cy="60" r="6" />
      </>;
  }
}

export function palette(level: VillageLevel) {
  return { "--accent": level.accent } as CSSProperties;
}

export function VillageScenery({ level }: { level: VillageLevel }) {
  return <span aria-hidden className={styles.scenery}>
    <svg viewBox="0 0 600 200" preserveAspectRatio="none">
      <Horizon landscape={level.landscape} />
    </svg>
  </span>;
}
