import { useState } from "react";
import { Lightbulb, Loader2, Lock } from "lucide-react";

const TIER = ["A gentle nudge", "The pattern to use", "Step-by-step plan"];

export default function HintsPanel({ hints, total, onReveal }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reveal = async () => {
    setLoading(true);
    setError("");
    try {
      await onReveal();
    } catch (e) {
      setError(e?.response?.data?.detail || "Could not load the hint.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="pm-card p-5" data-testid="hints-panel">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display font-semibold text-lg flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-sunshine" /> Hints
        </h3>
        <span className="font-mono text-xs text-ink-subtle" data-testid="hints-count">
          {hints.length} / {total || 3} revealed
        </span>
      </div>
      <ol className="space-y-3">
        {hints.map((h, i) => (
          <li key={i} className="bg-sunshine-light rounded-2xl p-4" data-testid={`hint-${i + 1}`}>
            <div className="text-[11px] font-mono uppercase tracking-wider text-ink-subtle mb-1">
              Hint {i + 1} · {TIER[i]}
            </div>
            <p className="text-sm leading-relaxed">{h}</p>
          </li>
        ))}
        {Array.from({ length: Math.max((total || 3) - hints.length - 1, 0) }).map((_, i) => (
          <li key={`l${i}`} className="flex items-center gap-2 text-xs text-ink-subtle border border-dashed border-warm-border rounded-2xl px-4 py-3">
            <Lock className="w-3.5 h-3.5" /> Hint {hints.length + i + 2} · {TIER[hints.length + i + 1]}
          </li>
        ))}
      </ol>
      {error && <p className="text-xs text-coral mt-3" data-testid="hints-error">{error}</p>}
      {hints.length < (total || 3) && (
        <button
          onClick={reveal}
          disabled={loading}
          className="pm-btn-secondary w-full mt-4 py-2.5 text-sm inline-flex items-center justify-center gap-2"
          data-testid="reveal-hint-btn"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lightbulb className="w-4 h-4 text-sunshine" />}
          Reveal hint {hints.length + 1}: {TIER[hints.length]}
        </button>
      )}
    </section>
  );
}
