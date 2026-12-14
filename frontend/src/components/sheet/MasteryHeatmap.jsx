import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { Flame } from "lucide-react";
import { makeApi } from "@/lib/api";

const CELL = {
  solved: { bg: "#2E8A57", label: "Solved" },
  solved_hints: { bg: "#8CC9A2", label: "Solved with hints" },
  attempted: { bg: "#F2AC43", label: "Attempted" },
  new: { bg: "#EFE7DA", label: "Not started" },
};

const heat = (score) => {
  if (score == null) return "#F3EDE2";
  if (score >= 80) return "#2E8A57";
  if (score >= 55) return "#7DBF8E";
  if (score >= 30) return "#F2C66D";
  if (score > 0) return "#F2A07B";
  return "#F6DCD2";
};

export default function MasteryHeatmap({ refreshKey }) {
  const { getToken } = useAuth();
  const navigate = useNavigate();
  const [topics, setTopics] = useState(null);

  useEffect(() => {
    makeApi(getToken).get("/mastery").then(({ data }) => setTopics(data.topics)).catch(() => setTopics([]));
  }, [getToken, refreshKey]);

  if (!topics) return null;

  return (
    <section className="pm-card p-6 sm:p-8 mb-8" data-testid="mastery-heatmap">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Flame className="w-5 h-5 text-terracotta" /> Topic mastery
          </h2>
          <p className="text-sm text-ink-muted">Each square is a problem. It warms up as you solve them.</p>
        </div>
        <Legend />
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {topics.map((t) => (
          <div key={t.topic} className="rounded-2xl p-4 border border-warm-border" style={{ background: `${heat(t.mastery)}22` }}
            data-testid={`mastery-topic-${t.topic.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="font-semibold text-sm">{t.topic}</span>
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-full"
                style={{ background: heat(t.mastery), color: t.mastery >= 55 ? "#FFFFFF" : "#241E19" }}
                data-testid={`mastery-pct-${t.topic.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`}>
                {t.mastery == null ? "—" : `${t.mastery}%`}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 min-h-[22px]">
              {t.problems.length === 0 && <span className="text-xs text-ink-subtle">Not in your plan yet</span>}
              {t.problems.map((p) => (
                <button key={p.id} onClick={() => navigate(`/problem/${p.id}`)} title={`${p.title} · ${CELL[p.status].label}`}
                  data-testid={`mastery-cell-${p.id}`} data-status={p.status}
                  className="w-[22px] h-[22px] rounded-md transition-transform hover:scale-125" style={{ background: CELL[p.status].bg }} />
              ))}
            </div>
            <div className="flex justify-between text-[11px] text-ink-subtle font-mono mt-3">
              <span>{t.solved}/{t.total} solved</span>
              {t.self_rating != null && <span>self-rated {t.self_rating}/5</span>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-ink-muted" data-testid="mastery-legend">
      {Object.entries(CELL).map(([k, c]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded" style={{ background: c.bg }} /> {c.label}
        </span>
      ))}
    </div>
  );
}
