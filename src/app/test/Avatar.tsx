export default function Avatar({ i }: { i: number }) {
  const k = i % 8,
    c = [
      "#6153a0",
      "#d46128",
      "#527d91",
      "#99619a",
      "#466357",
      "#315a93",
      "#965841",
      "#654970",
    ][k],
    bg = [
      "#ded8ff",
      "#ffe2bd",
      "#c6e5f1",
      "#f8d9f4",
      "#cbe8d7",
      "#cddfff",
      "#f1d4bf",
      "#ead6fb",
    ][k];
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 48 48"
      aria-hidden
      style={{ flexShrink: 0 }}
    >
      <circle cx="24" cy="24" r="24" fill={bg} />
      <ellipse cx="24" cy="45" rx="14" ry="8" fill={c} />
      {k % 3 === 2 ? (
        <g fill={c}>
          <circle cx="11" cy="15" r="7" />
          <circle cx="37" cy="15" r="7" />
        </g>
      ) : (
        <path d="M9 25 7 6 21 14H27L41 6 39 25" fill={c} />
      )}
      <path
        d="M6 27 Q8 10 24 11 Q40 10 42 27 Q38 39 24 41 Q10 39 6 27"
        fill={c}
      />
      {k === 0 || k === 5 ? (
        <g fill="#ffefd6">
          <circle cx="16" cy="26" r="9" />
          <circle cx="32" cy="26" r="9" />
        </g>
      ) : (
        <path
          fill="#fff5e7"
          d="M7 26Q19 24 24 32Q29 24 41 26Q37 38 24 40Q11 38 7 26"
        />
      )}
      <g fill="#202033">
        {[16, 32].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="25" rx="3" ry="4" />
            <circle cx={x - 1} cy="24" r="1" fill="white" />
          </g>
        ))}
        <path d="M20 31H28L24 36Z" fill={k === 0 ? "orange" : undefined} />
      </g>
      {k === 4 && <path d="M7 19H41L39 12H9Z" fill="#202033" />}
    </svg>
  );
}
