import { Sparkles, Gauge, HardDrive, Star, Loader2 } from "lucide-react";

export default function ReviewPanel({ review, loading, error }) {
  if (loading) {
    return (
      <Centered>
        <Loader2 className="w-6 h-6 animate-spin text-terracotta mb-2" />
        <p className="text-sm">Reading your code and working out its complexity…</p>
      </Centered>
    );
  }
  if (error) return <Centered><p className="text-sm text-coral" data-testid="review-error">{error}</p></Centered>;
  if (!review) {
    return (
      <Centered>
        <Sparkles className="w-7 h-7 mb-2 text-ink-faint" />
        <p className="text-sm">Press "Review my code" for a friendly complexity check and tips.</p>
      </Centered>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4" data-testid="review-panel">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm leading-relaxed" data-testid="review-summary">{review.summary}</p>
        <span className="shrink-0 inline-flex items-center gap-0.5" data-testid="review-rating" title="Interview readiness">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} className={`w-4 h-4 ${n <= (review.rating || 0) ? "text-sunshine fill-sunshine" : "text-ink-faint"}`} />
          ))}
        </span>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <Complexity icon={Gauge} label="Time" value={review.time_complexity} note={review.time_explanation} testid="review-time" />
        <Complexity icon={HardDrive} label="Space" value={review.space_complexity} note={review.space_explanation} testid="review-space" />
      </div>
      <div
        className={`text-xs font-semibold rounded-xl px-3 py-2 ${review.is_optimal ? "bg-mint-light text-mint" : "bg-sunshine-light text-[#A8620F]"}`}
        data-testid="review-optimal"
      >
        {review.is_optimal
          ? `Optimal time complexity (${review.optimal_time}). Lovely!`
          : `Best known time is ${review.optimal_time}. There's room to speed this up.`}
        <span className="font-normal text-ink-muted"> · {review.tests_passed}/{review.tests_total} tests passing</span>
      </div>
      {review.suggestions?.length > 0 && (
        <div>
          <div className="text-[11px] font-mono uppercase tracking-wider text-ink-subtle mb-2">Suggestions</div>
          <ul className="space-y-2" data-testid="review-suggestions">
            {review.suggestions.map((s, i) => (
              <li key={i} className="text-sm bg-canvas-alt rounded-xl px-3 py-2 leading-relaxed">{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Complexity({ icon: Icon, label, value, note, testid }) {
  return (
    <div className="bg-canvas-alt rounded-2xl p-3" data-testid={testid}>
      <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-ink-subtle">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <div className="font-mono text-lg font-semibold text-terracotta">{value}</div>
      <p className="text-xs text-ink-muted leading-relaxed">{note}</p>
    </div>
  );
}

function Centered({ children }) {
  return <div className="h-full flex flex-col items-center justify-center text-center text-ink-subtle p-6" data-testid="review-panel">{children}</div>;
}
