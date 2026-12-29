import s from "./NotificationBadge.module.css";

type BadgeProps = {
  count: number;
  label?: string;
  className?: string;
};

/** Place inside a positioned icon or button. The accessible label can include the full count. */
export function NotificationBadge({ count, label, className = "" }: BadgeProps) {
  if (!Number.isInteger(count) || count < 1) return null;
  return (
    <span className={`${s.badge} ${className}`} role="img"
      aria-label={label ?? `${count} new notification${count === 1 ? "" : "s"}`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function NewTag() {
  return <span className={`${s.badge} ${s.tag}`}>New</span>;
}
