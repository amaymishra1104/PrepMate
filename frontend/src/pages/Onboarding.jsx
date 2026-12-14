import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target, Building2, CalendarDays, Clock, Gauge, Sparkles,
  ArrowRight, ArrowLeft, Check, Loader2,
} from "lucide-react";
import { makeApi, generateSheetAndWait } from "@/lib/api";
import Header from "@/components/Header";

const ROLES = ["SDE 1 / Junior SWE", "SWE Intern", "Frontend Engineer", "Backend Engineer", "Full-Stack Engineer"];
const COMPANIES = [
  { name: "FAANG / Big Tech", note: "High bar on DP & Graphs" },
  { name: "Fast-growing Tech / Unicorn", note: "Balanced problem solving" },
  { name: "Fintech / HFT", note: "Hard, latency-focused" },
  { name: "High-volume Enterprise / IT Services", note: "Fundamentals first" },
];
const HOURS = [
  { v: 1, label: "Casual", sub: "1 hr/day" },
  { v: 2, label: "Balanced", sub: "2 hrs/day" },
  { v: 3, label: "Intensive", sub: "3–4 hrs/day" },
  { v: 5, label: "Beast Mode", sub: "5 hrs+/day" },
];
const DATE_PILLS = [
  { label: "In 2 weeks", days: 14 },
  { label: "In 30 days", days: 30 },
  { label: "In 60 days", days: 60 },
  { label: "In 90 days", days: 90 },
];
const TOPICS = [
  "Arrays & Hashing", "Two Pointers", "Sliding Window", "Stack & Queue",
  "Binary Search", "Linked Lists", "Trees & BST", "Graphs", "Dynamic Programming",
];
const STRENGTH_LABEL = { 1: "Needs Foundation", 2: "Needs Foundation", 3: "Solid", 4: "Interview Ready", 5: "Interview Ready" };
const STRENGTH_COLOR = { 1: "#F6D3C9", 2: "#F9DFC6", 3: "#FBE7B8", 4: "#D6E6F7", 5: "#CDEBD8" };

const LOADING_PHRASES = [
  "Curating greedy algorithms...",
  "Calibrating test cases...",
  "Writing reference solutions...",
  "Running solutions against tests...",
  "Discarding problems that fail...",
  "Optimizing your day-by-day plan...",
];

function futureISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function Onboarding() {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [generating, setGenerating] = useState(false);
  const [phrase, setPhrase] = useState(0);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const [role, setRole] = useState("");
  const [company, setCompany] = useState("");
  const [interviewDate, setInterviewDate] = useState("");
  const [hours, setHours] = useState(2);
  const [strengths, setStrengths] = useState(
    Object.fromEntries(TOPICS.map((t) => [t, 3]))
  );
  const [isEdit, setIsEdit] = useState(false);

  useEffect(() => {
    makeApi(getToken).get("/me/profile").then(({ data }) => {
      const p = data.profile;
      if (!p) return;
      setIsEdit(true);
      setRole(p.target_role || "");
      setCompany(p.company_type || "");
      setInterviewDate(p.interview_date || "");
      setHours(p.daily_hours || 2);
      setStrengths((s) => ({ ...s, ...(p.topic_strengths || {}) }));
    }).catch(() => {});
  }, [getToken]);

  const canNext =
    (step === 1 && role && company) ||
    (step === 2 && interviewDate && hours) ||
    step === 3 ||
    step === 4;

  const generate = async () => {
    setError("");
    setGenerating(true);
    const interval = setInterval(
      () => setPhrase((p) => (p + 1) % LOADING_PHRASES.length),
      1800
    );
    try {
      const api = makeApi(getToken);
      await api.post("/me/profile", {
        target_role: role,
        company_type: company,
        interview_date: interviewDate || null,
        daily_hours: hours,
        topic_strengths: strengths,
      });
      await generateSheetAndWait(api, setProgress);
      navigate("/", { replace: true });
    } catch (e) {
      setError(e?.response?.data?.detail || e?.message || "Something went wrong generating your sheet. Please try again.");
      setGenerating(false);
    } finally {
      clearInterval(interval);
    }
  };

  if (generating) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="pm-card p-10 max-w-md w-full text-center shadow-hard-xl" data-testid="generating-panel">
            <span className="inline-flex items-center justify-center w-16 h-16 bg-sunshine border border-warm-border rounded-2xl shadow-hard mb-6">
              <Loader2 className="w-8 h-8 animate-spin" strokeWidth={2.5} />
            </span>
            <h2 className="font-display text-2xl font-extrabold mb-3">Building your prep plan</h2>
            <AnimatePresence mode="wait">
              <motion.p
                key={phrase}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="font-mono text-sm text-ink-muted"
              >
                {LOADING_PHRASES[phrase]}
              </motion.p>
            </AnimatePresence>
            <p className="text-xs text-ink-subtle mt-6" data-testid="generating-progress">
              {progress?.days_total
                ? `${progress.days_done || 0} of ${progress.days_total} days ready — this can take a few minutes.`
                : "This can take a few minutes — we verify every problem."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Header />
      <div className="max-w-2xl mx-auto my-8 sm:my-12 px-4 w-full" data-testid="onboarding-wizard">
        {/* progress */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-ink-subtle">
              Step {step} of 4
            </span>
            <span className="font-mono text-xs font-bold text-ink-muted">{Math.round((step / 4) * 100)}%</span>
          </div>
          <div className="h-3 bg-white border border-warm-border rounded-full overflow-hidden" data-testid="onboarding-step-indicator">
            <motion.div
              className="h-full bg-violet2"
              initial={false}
              animate={{ width: `${(step / 4) * 100}%` }}
              transition={{ ease: [0.22, 1, 0.36, 1], duration: 0.4 }}
            />
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.3 }}
          >
            {step === 1 && (
              <Step icon={Target} title="Target role & dream company">
                <Label>Which role are you prepping for?</Label>
                <div className="flex flex-wrap gap-3 mb-8">
                  {ROLES.map((r) => (
                    <Chip key={r} active={role === r} onClick={() => setRole(r)} testid={`role-${r}`}>
                      {r}
                    </Chip>
                  ))}
                </div>
                <Label>What kind of company?</Label>
                <div className="grid sm:grid-cols-2 gap-3">
                  {COMPANIES.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => setCompany(c.name)}
                      data-testid={`company-${c.name}`}
                      className={`text-left p-4 rounded-xl border border-warm-border transition-all ${
                        company === c.name ? "bg-sunshine-light ring-2 ring-sunshine/70 shadow-hard" : "bg-white shadow-hard-sm hover:shadow-hard"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold">
                        <Building2 className="w-4 h-4" strokeWidth={2.5} /> {c.name}
                      </div>
                      <div className="text-xs text-ink-muted mt-1">{c.note}</div>
                    </button>
                  ))}
                </div>
              </Step>
            )}

            {step === 2 && (
              <Step icon={CalendarDays} title="Timeline & commitment">
                <Label>When is your interview?</Label>
                <div className="flex flex-wrap gap-3 mb-4">
                  {DATE_PILLS.map((p) => (
                    <Chip
                      key={p.label}
                      active={interviewDate === futureISO(p.days)}
                      onClick={() => setInterviewDate(futureISO(p.days))}
                      testid={`date-pill-${p.days}`}
                    >
                      {p.label}
                    </Chip>
                  ))}
                </div>
                <input
                  type="date"
                  className="pm-input mb-8"
                  value={interviewDate}
                  min={futureISO(1)}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  data-testid="interview-date-input"
                />
                <Label>How many hours can you study daily?</Label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {HOURS.map((h) => (
                    <button
                      key={h.v}
                      onClick={() => setHours(h.v)}
                      data-testid={`hours-${h.v}`}
                      className={`p-4 rounded-xl border border-warm-border text-center transition-all ${
                        hours === h.v ? "bg-mint text-white shadow-hard" : "bg-white shadow-hard-sm hover:shadow-hard"
                      }`}
                    >
                      <Clock className="w-5 h-5 mx-auto mb-1" strokeWidth={2.5} />
                      <div className="font-bold text-sm">{h.label}</div>
                      <div className="text-xs font-mono opacity-80">{h.sub}</div>
                    </button>
                  ))}
                </div>
              </Step>
            )}

            {step === 3 && (
              <Step icon={Gauge} title="Rate your topic strengths">
                <p className="text-sm text-ink-muted mb-6 -mt-2">
                  Drag each slider. We spend more time on your weak spots.
                </p>
                <div className="space-y-5">
                  {TOPICS.map((t) => (
                    <div key={t} className="pm-card p-4">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-bold text-sm">{t}</span>
                        <span
                          className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full border border-warm-border"
                          style={{ background: STRENGTH_COLOR[strengths[t]], color: "#241E19" }}
                        >
                          {STRENGTH_LABEL[strengths[t]]}
                        </span>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="5"
                        step="1"
                        value={strengths[t]}
                        onChange={(e) => setStrengths((s) => ({ ...s, [t]: Number(e.target.value) }))}
                        data-testid={`topic-slider-${t}`}
                        className="w-full accent-violet2 cursor-pointer"
                      />
                    </div>
                  ))}
                </div>
              </Step>
            )}

            {step === 4 && (
              <Step icon={Sparkles} title="Review & generate">
                <div className="pm-card p-6 space-y-4 mb-6">
                  <SummaryRow label="Target role" value={role} />
                  <SummaryRow label="Company" value={company} />
                  <SummaryRow label="Interview date" value={interviewDate || "Flexible"} />
                  <SummaryRow label="Daily study" value={HOURS.find((h) => h.v === hours)?.sub} />
                  <SummaryRow
                    label="Weakest topics"
                    value={
                      Object.entries(strengths)
                        .filter(([, v]) => v <= 2)
                        .map(([k]) => k)
                        .slice(0, 3)
                        .join(", ") || "None — nice!"
                    }
                  />
                </div>
                {error && (
                  <div className="bg-coral/15 border-2 border-coral rounded-xl p-3 text-sm font-semibold text-ink mb-4" data-testid="onboarding-error">
                    {error}
                  </div>
                )}
                <button
                  onClick={generate}
                  className="pm-btn-primary w-full py-4 text-lg flex items-center justify-center gap-2"
                  data-testid="onboarding-generate-sheet-btn"
                >
                  <Sparkles className="w-5 h-5" strokeWidth={2.5} /> {isEdit ? "Save Goals & Rebuild My Plan" : "Generate My Custom Prep Plan"}
                </button>
              </Step>
            )}
          </motion.div>
        </AnimatePresence>

        {/* nav */}
        <div className="flex items-center justify-between mt-8">
          <button
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="pm-btn-secondary px-5 py-2.5 flex items-center gap-2 disabled:opacity-40"
            data-testid="onboarding-back-btn"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={2.5} /> Back
          </button>
          {step < 4 && (
            <button
              onClick={() => canNext && setStep((s) => Math.min(4, s + 1))}
              disabled={!canNext}
              className="pm-btn-primary px-6 py-2.5 flex items-center gap-2"
              data-testid="onboarding-next-btn"
            >
              Next <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({ icon: Icon, title, children }) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <span className="flex items-center justify-center w-11 h-11 bg-violet2 text-white border border-warm-border rounded-xl shadow-hard-sm">
          <Icon className="w-5 h-5" strokeWidth={2.5} />
        </span>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function Label({ children }) {
  return <p className="font-mono text-xs font-bold uppercase tracking-widest text-ink-subtle mb-3">{children}</p>;
}

function Chip({ active, onClick, children, testid }) {
  return (
    <button
      onClick={onClick}
      data-testid={testid}
      className={`px-4 py-2 rounded-full border border-warm-border font-bold text-sm transition-all ${
        active ? "bg-sunshine-light ring-2 ring-sunshine/70 shadow-hard" : "bg-white shadow-hard-sm hover:shadow-hard"
      }`}
    >
      {children}
    </button>
  );
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="font-mono text-xs font-bold uppercase tracking-widest text-ink-subtle">{label}</span>
      <span className="font-bold text-sm text-right">{value}</span>
    </div>
  );
}
