import s from "./Profile.module.css";
import styles from "./Handoff.module.css";

export default function DashboardSkeleton({ profile = true }: { profile?: boolean }) {
  return <div role="status" className={s.profile}>
    <span className="sr-only">Loading your dashboard…</span>
    <div aria-hidden="true" className={s.body} data-layout={profile ? "Side card" : undefined}>
      <div className={s.layout}>
        {profile && <div className={`${s.panel} ${styles.player}`}>
          <div className="size-24 rounded-full" />
          <div className="h-5 w-28 rounded-full" />
          <div className="h-3 w-20 rounded-full" />
          <div className="h-16 w-full rounded-xl" />
        </div>}
        <div className={s.overview}>
          {profile && <div className={`${styles.lines} flex h-12 items-center justify-between`}>
            <div className="h-6 w-1/4 rounded-full" />
            <div className="h-10 w-1/2 max-w-60 rounded-2xl" />
          </div>}
          <div className={s.metrics}>
            {[0, 1, 2, 3].map(index => <div key={index} className={`${styles.lines} grid gap-3`}>
              <div className="h-3 w-3/4 rounded-full" />
              <div className="h-8 w-1/2 rounded-lg" />
              <div className="h-3 w-2/3 rounded-full" />
            </div>)}
          </div>
          <div className={s.middle}>
            {[0, 1].map(index => <div key={index} className={s.panel}>
              <div className={`${styles.lines} grid gap-5`}>
                <div className="h-5 w-2/5 rounded-full" />
                <div className="h-56 rounded-xl" />
              </div>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
