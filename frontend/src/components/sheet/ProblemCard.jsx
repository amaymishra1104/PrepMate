import { ShieldCheck, Clock, Tag, CheckCircle2 } from "lucide-react";

const DIFF = {
  Easy: { bg: "#EBF7EF", text: "#2E8A57" },
  Medium: { bg: "#FEF0C7", text: "#A8620F" },
  Hard: { bg: "#FDF0ED", text: "#B5432D" },
};

export default function ProblemCard({ problem, index, onOpen }) {
  const d = DIFF[problem.difficulty] || DIFF.Medium;
  return (
    <button
      onClick={() => onOpen(problem)}
      data-testid={`problem-card-${problem.id}`}
      className="pm-card p-5 text-left w-full hover:-translate-y-1 hover:shadow-hard-lg transition-all duration-150 flex flex-col"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <h3 className="font-display font-bold text-lg leading-tight">
          <span className="text-ink-subtle font-mono text-sm mr-1">#{index + 1}</span>
          {problem.title}
        </h3>
        <span
          className="shrink-0 font-mono text-[11px] font-bold px-2.5 py-1 rounded-full border border-warm-border"
          style={{ background: d.bg, color: d.text }}
        >
          {problem.difficulty}
        </span>
      </div>

      <p className="text-sm text-ink-muted leading-relaxed mb-4 line-clamp-3">
        {problem.statement}
      </p>

      <div className="flex flex-wrap items-center gap-2 mt-auto">
        <span className="inline-flex items-center gap-1 bg-canvas-alt border border-warm-border rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
          <Tag className="w-3 h-3" strokeWidth={2.5} /> {problem.pattern}
        </span>
        <span className="inline-flex items-center gap-1 bg-white border border-warm-border rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold">
          <Clock className="w-3 h-3" strokeWidth={2.5} /> {problem.estimated_minutes}m
        </span>
      </div>

      {problem.solved ? (
        <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-mint" data-testid="problem-solved-badge">
          <CheckCircle2 className="w-4 h-4" strokeWidth={2.5} /> Solved
        </div>
      ) : problem.verified && (
        <div
          className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-mint"
          data-testid="problem-verified-badge"
        >
          <ShieldCheck className="w-4 h-4" strokeWidth={2.5} />
          Verified · {problem.num_test_cases} test cases passed
        </div>
      )}
    </button>
  );
}
