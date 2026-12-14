import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { motion } from "framer-motion";
import {
  Loader2, CalendarClock, Target, RefreshCw, ListChecks, Sparkles, AlertCircle,
} from "lucide-react";
import { makeApi, generateSheetAndWait } from "@/lib/api";
import Header from "@/components/Header";
import ProblemCard from "@/components/sheet/ProblemCard";
import CountdownBanner from "@/components/sheet/CountdownBanner";
import MasteryHeatmap from "@/components/sheet/MasteryHeatmap";

export default function Dashboard({ profile }) {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeDay, setActiveDay] = useState(null);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);

  const load = async () => {
    try {
      const api = makeApi(getToken);
      const { data } = await api.get("/sheet");
      setSheet(data.sheet);
    } catch (e) {
      setError("Could not load your sheet.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const regenerate = async () => {
    setRegenerating(true);
    setError("");
    try {
      const api = makeApi(getToken);
      await generateSheetAndWait(api, setProgress);
      const { data } = await api.get("/sheet");
      setSheet(data.sheet);
      setActiveDay(null);
    } catch (e) {
      setError(e?.response?.data?.detail || e?.message || "Could not generate your sheet.");
    } finally {
      setRegenerating(false);
      setProgress(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-violet2" strokeWidth={2.5} />
      </div>
    );
  }

  const meta = sheet?.meta || {};
  const days = sheet?.days || [];
  const hasProblems = days.some((d) => d.problems.length > 0);
  const todayIdx = Math.max(days.findIndex((d) => d.day === sheet?.today?.day), 0);
  const dayIdx = activeDay ?? todayIdx;

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Header />
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-8">
        {hasProblems && <CountdownBanner today={sheet?.today} />}
        {/* stats bar */}
        <section
          className="grid grid-cols-1 md:grid-cols-12 gap-4 mb-8"
          data-testid="dashboard-header-stats"
        >
          <StatCard className="md:col-span-4" color="#F2EFFF" icon={CalendarClock}
            label="Days until interview"
            value={sheet?.today?.days_left != null ? `${Math.max(sheet.today.days_left, 0)} days` : "Flexible"} />
          <StatCard className="md:col-span-4" color="#FEF5E7" icon={Target}
            label="Target"
            value={`${meta.target_role || profile?.target_role || ""}`}
            sub={meta.company_type || profile?.company_type} />
          <StatCard className="md:col-span-4" color="#EBF7EF" icon={ListChecks}
            label="Verified problems"
            value={`${meta.total_problems ?? 0}`}
            sub={meta.difficulty_split
              ? `${meta.difficulty_split.Easy || 0}E · ${meta.difficulty_split.Medium || 0}M · ${meta.difficulty_split.Hard || 0}H`
              : null} />
        </section>

        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">Your Prep Sheet</h1>
            <p className="text-sm text-ink-muted mt-1">
              A day-by-day plan, every problem verified against its test cases.
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => navigate("/onboarding")} className="pm-btn-secondary px-4 py-2.5 text-sm" data-testid="edit-goals-btn">
              Edit goals
            </button>
            <button onClick={regenerate} disabled={regenerating} className="pm-btn-primary px-4 py-2.5 text-sm flex items-center gap-2" data-testid="regenerate-sheet-btn">
              {regenerating ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.5} /> : <RefreshCw className="w-4 h-4" strokeWidth={2.5} />}
              {regenerating
                ? progress?.days_total ? `Generating ${progress.days_done || 0}/${progress.days_total}…` : "Generating…"
                : "Regenerate"}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-coral/15 border-2 border-coral rounded-xl p-3 text-sm font-semibold mb-6 flex items-center gap-2" data-testid="dashboard-error">
            <AlertCircle className="w-4 h-4" strokeWidth={2.5} /> {error}
          </div>
        )}

        {!hasProblems ? (
          <div className="pm-card p-10 text-center" data-testid="empty-sheet">
            <Sparkles className="w-8 h-8 mx-auto mb-3 text-violet2" strokeWidth={2.5} />
            <h3 className="font-display text-xl font-bold mb-2">No problems yet</h3>
            <p className="text-sm text-ink-muted mb-5">Generate your personalized sheet to get started.</p>
            <button onClick={regenerate} disabled={regenerating} className="pm-btn-primary px-6 py-3 inline-flex items-center gap-2">
              {regenerating ? <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2.5} /> : <Sparkles className="w-4 h-4" strokeWidth={2.5} />}
              Generate Sheet
            </button>
          </div>
        ) : (
          <>
            {/* day selector */}
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 mb-6" data-testid="day-timeline-selector">
              {days.map((d, i) => (
                <button
                  key={d.day}
                  onClick={() => setActiveDay(i)}
                  data-testid={`day-chip-${d.day}`}
                  className={`shrink-0 px-4 py-2.5 rounded-xl border border-warm-border font-bold text-sm transition-all ${
                    dayIdx === i ? "bg-sunshine-light ring-2 ring-sunshine/70 shadow-hard" : "bg-white shadow-hard-sm hover:shadow-hard"
                  }`}
                >
                  <div className="font-display">Day {d.day}</div>
                  <div className="text-[11px] font-mono font-semibold opacity-70">{d.topic}</div>
                </button>
              ))}
            </div>

            {/* problems */}
            <motion.div
              key={dayIdx}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {(days[dayIdx]?.problems || []).map((p, i) => (
                <ProblemCard key={p.id} problem={p} index={i} onOpen={() => navigate(`/problem/${p.id}`)} />
              ))}
            </motion.div>
            {(days[dayIdx]?.problems || []).length === 0 && (
              <p className="text-sm text-ink-muted">No verified problems for this day — try regenerating.</p>
            )}
          </>
        )}
        {hasProblems && (
          <div className="mt-10">
            <MasteryHeatmap refreshKey={sheet?.generated_at} />
          </div>
        )}
      </main>
    </div>
  );
}

function StatCard({ className = "", color, icon: Icon, label, value, sub }) {
  return (
    <div className={`pm-card p-5 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="flex items-center justify-center w-11 h-11 border border-warm-border rounded-xl shadow-hard-sm shrink-0" style={{ background: color }}>
          <Icon className="w-5 h-5 text-ink" strokeWidth={2.5} />
        </span>
        <div className="min-w-0">
          <div className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink-subtle">{label}</div>
          <div className="font-display text-xl font-extrabold tracking-tight truncate">{value || "—"}</div>
          {sub && <div className="text-xs text-ink-muted font-mono truncate">{sub}</div>}
        </div>
      </div>
    </div>
  );
}
