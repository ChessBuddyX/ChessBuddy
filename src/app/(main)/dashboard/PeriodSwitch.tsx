import { startTransition, useOptimistic } from "react";
import type { Period } from "@/backend/lib/training/insights";
import s from "./Profile.module.css";

export const periods = [9, 30, 90] as const;

export default function PeriodSwitch({ days, onChange, preview = false }: {
  days: Period;
  onChange: (days: Period) => void;
  preview?: boolean;
}) {
  const [selected, select] = useOptimistic(days);

  function choose(value: Period) {
    if (selected === value) return;
    startTransition(() => {
      select(value);
      onChange(value);
    });
  }

  return (
    <div className={`${s.switches} ${s.periods}`} role="group" aria-label="Report period">
      <span aria-hidden="true" className={s.periodPill}
        style={{ transform: `translateX(calc(${periods.indexOf(selected)} * (100% + var(--period-gap))))` }} />
      {periods.map(value => (
        <button key={value} type="button" aria-label={preview ? value + " days" : "Last " + value + " days"}
          aria-pressed={selected === value} onClick={() => choose(value)}>
          {value}<span>d<span>ays</span></span>
        </button>
      ))}
    </div>
  );
}
