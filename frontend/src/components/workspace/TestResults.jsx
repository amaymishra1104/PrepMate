import { useState } from "react";
import { CheckCircle2, XCircle, FlaskConical } from "lucide-react";

const fmt = (v) => (v === undefined ? "—" : JSON.stringify(v));

export default function TestResults({ result }) {
  const [active, setActive] = useState(0);

  if (!result) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center text-ink-subtle p-6" data-testid="test-results-panel">
        <FlaskConical className="w-7 h-7 mb-2 text-ink-faint" />
        <p className="text-sm">Run your code to see how it does on each test case.</p>
      </div>
    );
  }

  const cases = result.results || [];
  const current = cases[Math.min(active, cases.length - 1)];

  return (
    <div className="h-full flex flex-col p-4 overflow-y-auto" data-testid="test-results-panel">
      <div
        className={`text-sm font-semibold mb-3 ${result.all_passed ? "text-mint" : "text-coral"}`}
        data-testid="test-results-summary"
      >
        {result.all_passed ? "All tests passed. Problem solved!" : `${result.passed} of ${result.total} tests passed`}
      </div>
      {result.error && (
        <pre className="font-mono text-xs bg-coral-light text-coral rounded-xl p-3 mb-3 whitespace-pre-wrap" data-testid="test-results-error">
          {result.error}
        </pre>
      )}
      <div className="flex flex-wrap gap-2 mb-3">
        {cases.map((c, i) => (
          <button
            key={i}
            onClick={() => setActive(i)}
            data-testid={`test-case-tab-${i + 1}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              i === active ? "bg-canvas-alt border-warm-border-strong" : "bg-white border-warm-border hover:bg-canvas"
            }`}
          >
            {c.passed ? <CheckCircle2 className="w-3.5 h-3.5 text-mint" /> : <XCircle className="w-3.5 h-3.5 text-coral" />}
            Case {i + 1}
          </button>
        ))}
      </div>
      {current && (
        <div className="space-y-2 font-mono text-xs" data-testid="test-case-detail">
          <Row label="Input" value={fmt(current.input)} />
          <Row label="Expected" value={fmt(current.expected)} />
          <Row label="Your output" value={current.error && !result.error ? current.error : fmt(current.actual)} bad={!current.passed} />
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bad }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-ink-subtle mb-1">{label}</div>
      <div className={`rounded-xl px-3 py-2 break-all ${bad ? "bg-coral-light text-coral" : "bg-canvas-alt"}`}>{value}</div>
    </div>
  );
}
