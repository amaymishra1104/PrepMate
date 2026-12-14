import { Clock, Tag, Layers, CheckCircle2 } from "lucide-react";

export const DIFF = {
  Easy: { bg: "#EBF7EF", text: "#2E8A57" },
  Medium: { bg: "#FEF5E7", text: "#A8620F" },
  Hard: { bg: "#FDF0ED", text: "#B5432D" },
};

export default function ProblemInfo({ problem }) {
  const d = DIFF[problem.difficulty] || DIFF.Medium;
  return (
    <section className="pm-card p-6" data-testid="problem-info">
      <div className="flex items-start justify-between gap-3 mb-3">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight" data-testid="problem-title">
          {problem.title}
        </h1>
        {problem.solved && (
          <span className="shrink-0 inline-flex items-center gap-1 bg-mint-light text-mint rounded-full px-3 py-1 text-xs font-semibold" data-testid="problem-solved-badge">
            <CheckCircle2 className="w-3.5 h-3.5" /> Solved
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2 mb-5">
        <span className="text-xs font-semibold px-3 py-1 rounded-full" style={{ background: d.bg, color: d.text }}>{problem.difficulty}</span>
        <Chip icon={Layers}>{problem.topic}</Chip>
        <Chip icon={Tag}>{problem.pattern}</Chip>
        <Chip icon={Clock}>{problem.estimated_minutes} min</Chip>
      </div>
      <p className="text-[15px] leading-relaxed whitespace-pre-line mb-6">{problem.statement}</p>

      {(problem.examples || []).map((ex, i) => (
        <div key={i} className="bg-canvas-alt rounded-2xl p-4 mb-3 font-mono text-xs space-y-1">
          <div className="font-sans font-semibold text-sm mb-1">Example {i + 1}</div>
          <div><span className="text-ink-subtle">Input:</span> {ex.input}</div>
          <div><span className="text-ink-subtle">Output:</span> {ex.output}</div>
          {ex.explanation && <div className="font-sans text-ink-muted pt-1">{ex.explanation}</div>}
        </div>
      ))}

      {problem.constraints?.length > 0 && (
        <div className="mt-5">
          <div className="text-xs font-mono uppercase tracking-wider text-ink-subtle mb-2">Constraints</div>
          <ul className="list-disc pl-5 space-y-1 text-sm text-ink-muted">
            {problem.constraints.map((c, i) => <li key={i} className="font-mono text-xs">{c}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}

function Chip({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1 bg-white border border-warm-border rounded-full px-3 py-1 text-xs font-medium text-ink-muted">
      <Icon className="w-3 h-3" /> {children}
    </span>
  );
}
