import DashboardSkeleton from "./DashboardSkeleton";
import "./mobile.css";

export default function Loading() {
  return <div className="dashboard mx-auto max-w-[1440px] space-y-5 px-4 pt-6 max-[360px]:px-3 sm:space-y-6 sm:px-6 sm:pt-8 lg:px-8 xl:px-10 xl:pt-10">
    <div aria-hidden="true" className="h-15 rounded-2xl bg-surface lg:h-16" />
    <DashboardSkeleton />
  </div>;
}
