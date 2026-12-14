import { CalendarClock, Clock, Sun } from "lucide-react";

const cheer = (solved, total) => {
  if (total === 0) return "A light day. Review yesterday's problems.";
  if (solved === 0) return "Pick one problem and get warmed up.";
  if (solved < total) return "Nice momentum. Keep going!";
  return "All done for today. Lovely work!";
};

export default function CountdownBanner({ today }) {
  if (!today) return null;
  const { day, topic, total, solved, minutes, daily_hours: hours, days_left: left } = today;
  const pct = total ? Math.round((solved / total) * 100) : 0;
  const leftLabel = left == null ? "No date set" : left > 0 ? `${left} day${left === 1 ? "" : "s"} to go` : left === 0 ? "Interview day!" : "Interview passed";

  return (
    <section className="pm-card p-6 sm:p-8 mb-8 bg-gradient-to-br from-white to-sunshine-light" data-testid="daily-countdown-banner">
      <div className="flex flex-col lg:flex-row lg:items-center gap-6">
        <div className="flex items-center gap-4 shrink-0">
          <span className="w-16 h-16 rounded-3xl bg-sunshine/20 flex items-center justify-center">
            <Sun className="w-8 h-8 text-sunshine" />
          </span>
          <div>
            <span className="inline-flex items-center gap-1.5 bg-white border border-warm-border rounded-full px-3 py-1 text-xs font-semibold text-terracotta" data-testid="banner-days-left">
              <CalendarClock className="w-3.5 h-3.5" /> {leftLabel}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold mt-2" data-testid="banner-today-topic">
              Day {day}: {topic}
            </h2>
            <p className="text-sm text-ink-muted">{cheer(solved, total)}</p>
          </div>
        </div>
        <div className="flex-1 grid sm:grid-cols-2 gap-4 lg:pl-6 lg:border-l border-warm-border">
          <div data-testid="banner-time-today">
            <div className="text-xs font-mono uppercase tracking-wider text-ink-subtle mb-1">Time to set aside</div>
            <div className="font-display text-lg font-semibold flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-terracotta" /> {hours ? `${hours} hr${hours > 1 ? "s" : ""} today` : `${minutes} min`}
            </div>
            <div className="text-xs text-ink-muted">about {minutes} min of problems</div>
          </div>
          <div data-testid="banner-solved-today">
            <div className="text-xs font-mono uppercase tracking-wider text-ink-subtle mb-1">Today's problems</div>
            <div className="font-display text-lg font-semibold">{solved} of {total} solved</div>
            <div className="h-2.5 bg-canvas-alt rounded-full mt-2 overflow-hidden">
              <div className="h-full bg-mint rounded-full transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
