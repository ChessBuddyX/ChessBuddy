import { bots } from "@/lib/bots";

export default function Portrait({ index, className }: { index: number; className: string }) {
  const { color } = bots[index];
  const ink = "#211c35";
  const cream = "#fff2d8";
  const owl = index === 0;
  const bear = index === 2;
  return <svg viewBox="0 0 100 100" aria-hidden className={className} fill={color}>
    <circle cx="50" cy="50" r="49" opacity=".15" />
    <path d="M18 85Q50 40 82 85Q50 110 18 85" />
    <path d="M22 73L50 96L78 73V65H22" fill={ink} />
    <path d="M29 77L50 90L71 77" stroke={color} strokeWidth="3" fill="none" />
    {bear ? <>
      <circle cx="24" cy="32" r="14" /><circle cx="76" cy="32" r="14" />
      <circle cx="24" cy="32" r="8" fill={ink} /><circle cx="76" cy="32" r="8" fill={ink} />
    </> : <path d="M17 49L15 12L44 30H56L85 12L83 49" />}
    <path d={index === 1 || index === 4
      ? "M10 54L26 31Q50 12 74 31L90 54L50 83Z"
      : "M15 51Q15 22 50 22T85 51Q85 79 50 79T15 51"} />
    {index === 1 && <path d="M10 54Q31 50 50 67Q69 50 90 54L50 83Z" fill={cream} />}
    {index === 3 && <path d="M54 24A8 8 0 1 0 60 36A11 11 0 1 1 54 24" fill={cream} />}
    {index === 4 && <path d="M27 10L42 19L50 4L58 19L73 10L68 26H32Z" fill="#ffcf56" />}
    {[0,1].map(i => <g key={i} transform={i ? "translate(100 0) scale(-1 1)" : undefined}>
      {owl && <circle cx="34" cy="49" r="17" fill={cream} />}
      {index === 4 && <path d="M16 32L45 44L36 60Z" fill={cream} />}
      {index === 3 && <path d="M9 58L32 60M12 68L32 64" stroke={ink} strokeWidth="2" />}
      <ellipse cx="35" cy="49" rx={owl ? 10 : 5} ry={owl ? 11 : 7} fill={ink} />
      <circle cx="34" cy="46" r="2" fill="white" />
    </g>)}
    {bear && <ellipse cx="50" cy="63" rx="15" ry="11" fill={cream} />}
    <path d={owl ? "M43 59L50 69L57 59" : "M43 59Q50 55 57 59L50 66Z"} fill={owl ? "#e89631" : ink} />
    <path d="M44 87L50 81L56 87L50 93Z" fill={cream} />
  </svg>;
}
