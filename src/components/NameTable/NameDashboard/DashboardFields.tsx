import type { ReactNode } from "react";

export function DashboardFields({ children }: { children: ReactNode }) {
  return (
    <dl className="grid gap-y-0.5 [&>div]:grid [&>div]:min-h-7 [&>div]:grid-cols-[fit-content(46%)_minmax(0,1fr)] [&>div]:items-center [&>div]:gap-x-3 [&_dt]:[overflow-wrap:anywhere] [&_dd]:min-w-0 [&_dd]:text-right [&_dd]:text-xs [&_dd]:leading-5 [&_dd]:[overflow-wrap:anywhere]">
      {children}
    </dl>
  );
}
