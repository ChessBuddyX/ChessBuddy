import type { ReactNode } from "react";
import { ChartNoAxesCombined, Crosshair, LayoutDashboard, Target, Trophy } from "lucide-react";
import type { ProfileReport } from "./profileData";
import s from "./Profile.module.css";

const icons = {
  Profile: LayoutDashboard,
  Performance: ChartNoAxesCombined,
  Weaknesses: Target,
  Training: Crosshair,
  Achievements: Trophy,
};

type Period = ProfileReport["days"];

export default function ReportToolbar({ section, days, changePeriod, preview, children }: {
  section: keyof typeof icons;
  days: Period;
  changePeriod: (days: Period) => void;
  preview?: boolean;
  children?: ReactNode;
}) {
  const Title = preview ? "h3" : "h1";
  const Icon = icons[section];
  return <div className={s.toolbar}>
    <Title className={s.title}><Icon size={21} />{preview && section === "Profile" ? "Overview" : section}</Title>
    <div className={s.switches} role="group" aria-label="Report period">
      {([9, 30, 90] as const).map(value => <button key={value} aria-label={preview ? value + " days" : "Last " + value + " days"}
        aria-pressed={value === days} onClick={() => changePeriod(value)}>
        {value}<span>d<span>ays</span></span>
      </button>)}
    </div>
    {children}
  </div>;
}
