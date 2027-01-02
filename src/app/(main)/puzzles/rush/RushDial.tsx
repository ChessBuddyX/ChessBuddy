import { useId } from "react";
import styles from "./Rush.module.css";

export default function RushDial() {
  const id = useId();
  const gold = `url(#${id}-gold)`;
  const metal = `url(#${id}-metal)`;
  return (
    <svg className={styles.dial} viewBox="0 0 480 400" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-gold`} x2=".7" y2="1">
          <stop stopColor="#fff5b5" /><stop offset=".5" stopColor="#ffda4c" /><stop offset="1" stopColor="#f59919" />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x2=".4" y2="1">
          <stop stopColor="#595655" /><stop offset=".46" stopColor="#262524" /><stop offset="1" stopColor="#111110" />
        </linearGradient>
        <radialGradient id={`${id}-face`}>
          <stop stopColor="#3d3524" /><stop offset="1" stopColor="#151515" />
        </radialGradient>
        <path id={`${id}-spark`} d="M0-13Q1-1 12 0Q1 1 0 13Q-1 1-12 0Q-1-1 0-13" fill={gold} />
      </defs>
      <g transform="translate(275 212)">
        <g transform="rotate(16)" stroke="#121212" strokeWidth="4">
          <path d="M-12-160v-24h24v24m-2 6 88 34 12-18 17 13-16 24" fill={metal} />
          <rect x="-32" y="-199" width="64" height="26" fill={gold} rx="8" />
          <path d="M-21-194v15m8-15v15m9-15v15m8-15v15m9-15v15m8-15v15" stroke="#754a14" opacity=".5" />
          <rect x="0" y="-14" width="38" height="18" rx="6" fill={gold} transform="translate(107 -133) rotate(38)" />
        </g>
        <circle r="160" cy="6" fill="#0c0c0c" />
        <circle r="160" fill={metal} stroke={metal} strokeWidth="4" />
        <circle r="146" fill={`url(#${id}-face)`} stroke="#0a0a0a" strokeWidth="7" />
        <circle r="140" stroke="#4a4741" strokeWidth="5" />
        <circle r="140" stroke={gold} strokeWidth="8" strokeDasharray="630 250" strokeLinecap="round" transform="rotate(194)" />
        {Array.from({ length: 60 }, (_, i) => <path key={i} transform={`rotate(${i * 6})`}
          d={i % 5 === 0 ? "M0 -126v13" : "M0 -126v5"} stroke={i % 5 === 0 ? "#ffdf7a" : "#78716a"} strokeWidth={i % 5 === 0 ? 4 : 2} />)}
        <g transform="skewX(-10)" fill={gold}>
          <path d="M-258-45h143l-18 7h-125zm50 18h130l-25 12h-105zm-57 30h161l-18 7h-143zm68 20h113l-9 11h-104zm-36 31h112l-30 5h-82z" />
          <path d="M-55 60C-61 7 3 15 6-37l-30 23-4 17-26 6-13-27 37-52-1-21 21 12 16-12 2 17C68-64 75-8 57 60Z" />
          <path fill="#241e16" d="M-28-48l12-5-6 10-7 1zm-28 33 7-6-2 9zm95-29C60-5 12 15 21 60H-7c-1-43 57-63 46-104Z" />
          <path fill="#f7ab29" d="M41-66C68-18 26 12 33 60H14C7 12 68-16 41-66Z" />
          <path d="M-59 69H56l9 17H-68z" />
        </g>
      </g>
      <use href={`#${id}-spark`} x="104" y="102" />
      <use href={`#${id}-spark`} x="421" y="83" />
      <use href={`#${id}-spark`} x="395" y="337" />
      <use href={`#${id}-spark`} x="138" y="310" />
    </svg>
  );
}
