import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import { X, ShieldCheck, Clock, Tag, Layers } from "lucide-react";

const DIFF = {
  Easy: { bg: "#D1FADF", text: "#027A48" },
  Medium: { bg: "#FEF0C7", text: "#B54708" },
  Hard: { bg: "#FEE4E2", text: "#B42318" },
};

const TABS = [
  { id: "description", label: "Description", testid: "problem-tab-description" },
  { id: "examples", label: "Examples", testid: "problem-tab-examples" },
  { id: "testcases", label: "Test Cases", testid: "problem-tab-testcases" },
];

export default function ProblemDrawer({ problem, onClose }) {
  const [tab, setTab] = useState("description");
  if (!problem) return null;
  const d = DIFF[problem.difficulty] || DIFF.Medium;

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[60] bg-ink/40 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="absolute right-0 top-0 h-full w-full sm:max-w-xl bg-canvas border-l-2 border-ink overflow-y-auto"
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 240 }}
          onClick={(e) => e.stopPropagation()}
          data-testid="problem-detail-drawer"
        >
          {/* header */}
          <div className="sticky top-0 bg-canvas border-b-2 border-ink p-5 z-10">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-2xl font-extrabold tracking-tight pr-2">{problem.title}</h2>
              <button
                onClick={onClose}
                className="shrink-0 w-9 h-9 flex items-center justify-center bg-white border-2 border-ink rounded-xl shadow-hard-sm hover:shadow-hard transition-all"
                data-testid="problem-drawer-close"
              >
                <X className="w-5 h-5" strokeWidth={2.5} />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-full border-2 border-ink" style={{ background: d.bg, color: d.text }}>
                {problem.difficulty}
              </span>
              <span className="inline-flex items-center gap-1 bg-white border-2 border-ink rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
                <Tag className="w-3 h-3" strokeWidth={2.5} /> {problem.pattern}
              </span>
              <span className="inline-flex items-center gap-1 bg-white border-2 border-ink rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
                <Layers className="w-3 h-3" strokeWidth={2.5} /> {problem.topic}
              </span>
              <span className="inline-flex items-center gap-1 bg-white border-2 border-ink rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
                <Clock className="w-3 h-3" strokeWidth={2.5} /> {problem.estimated_minutes}m
              </span>
            </div>
            {problem.verified && (
              <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-mint" data-testid="problem-drawer-verified-badge">
                <ShieldCheck className="w-4 h-4" strokeWidth={2.5} />
                Verified with reference solution · {problem.num_test_cases} test cases passed
              </div>
            )}
          </div>

          {/* tabs */}
          <div className="flex gap-2 p-4 border-b-2 border-ink/10">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                data-testid={t.testid}
                className={`px-4 py-2 rounded-full border-2 border-ink font-bold text-sm transition-all ${
                  tab === t.id ? "bg-violet2 text-white shadow-hard-sm" : "bg-white hover:shadow-hard-sm"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-5 space-y-5">
            {tab === "description" && (
              <>
                <section>
                  <SectionTitle>Problem Statement</SectionTitle>
                  <p className="text-sm leading-relaxed whitespace-pre-line">{problem.statement}</p>
                </section>
                {problem.constraints?.length > 0 && (
                  <section>
                    <SectionTitle>Constraints</SectionTitle>
                    <ul className="space-y-1">
                      {problem.constraints.map((c, i) => (
                        <li key={i} className="font-mono text-xs bg-white border-2 border-ink rounded-lg px-3 py-1.5">{c}</li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}

            {tab === "examples" && (
              <section className="space-y-4">
                <SectionTitle>Examples</SectionTitle>
                {(problem.examples || []).map((ex, i) => (
                  <div key={i} className="pm-card p-4">
                    <div className="font-mono text-xs mb-2">
                      <span className="font-bold text-ink-subtle">Input:</span> {ex.input}
                    </div>
                    <div className="font-mono text-xs mb-2">
                      <span className="font-bold text-ink-subtle">Output:</span> {ex.output}
                    </div>
                    {ex.explanation && (
                      <div className="text-xs text-ink-muted leading-relaxed">{ex.explanation}</div>
                    )}
                  </div>
                ))}
              </section>
            )}

            {tab === "testcases" && (
              <section>
                <SectionTitle>Validated Test Cases</SectionTitle>
                <div className="mb-3">
                  <span className="font-mono text-xs bg-canvas-alt border-2 border-ink rounded-lg px-3 py-1.5">
                    fn {problem.function_name}({(problem.params || []).join(", ")})
                  </span>
                </div>
                <div className="space-y-2">
                  {(problem.test_cases || []).map((tc, i) => (
                    <div key={i} className="pm-card p-3 font-mono text-xs flex items-center gap-3">
                      <span className="shrink-0 w-6 h-6 flex items-center justify-center bg-mint text-white border-2 border-ink rounded-md font-bold">
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate"><span className="text-ink-subtle">in:</span> {JSON.stringify(tc.input)}</div>
                        <div className="truncate"><span className="text-ink-subtle">out:</span> {JSON.stringify(tc.output)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function SectionTitle({ children }) {
  return <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-ink-subtle mb-2">{children}</h3>;
}
