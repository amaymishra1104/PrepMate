import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { ArrowLeft, Loader2, Play, RotateCcw } from "lucide-react";
import { makeApi } from "@/lib/api";
import { starterCode, LANGUAGES } from "@/lib/starter";
import Header from "@/components/Header";
import ProblemInfo from "@/components/workspace/ProblemInfo";
import HintsPanel from "@/components/workspace/HintsPanel";
import CodeEditor from "@/components/workspace/CodeEditor";
import TestResults from "@/components/workspace/TestResults";

export default function ProblemWorkspace() {
  const { id } = useParams();
  const { getToken } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState({});
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    makeApi(getToken).get(`/problems/${id}`)
      .then(({ data: d }) => {
        const p = d.problem;
        const saved = d.progress.code || {};
        setCode(Object.fromEntries(LANGUAGES.map((l) => [l.id, saved[l.id] || starterCode(l.id, p.function_name, p.params)])));
        if (d.progress.language) setLanguage(d.progress.language);
        setData(d);
      })
      .catch((e) => setError(e?.response?.data?.detail || "Could not load this problem."));
  }, [id, getToken]);

  const run = async () => {
    if (running) return;
    setRunning(true);
    try {
      const { data: r } = await makeApi(getToken).post(`/problems/${id}/run`, { language, code: code[language] });
      setResult({ ...r, _run: Date.now() });
      if (r.all_passed) setData((d) => ({ ...d, problem: { ...d.problem, solved: true } }));
    } catch (e) {
      setResult({ error: e?.response?.data?.detail?.toString() || "Could not run your code.", results: [], passed: 0, total: 0, _run: Date.now() });
    } finally {
      setRunning(false);
    }
  };

  const reveal = async () => {
    const { data: h } = await makeApi(getToken).post(`/problems/${id}/hints/reveal`);
    setData((d) => ({ ...d, hints: h.hints }));
  };

  if (error) return <Shell><p className="text-coral" data-testid="problem-error">{error}</p></Shell>;
  if (!data) return <Shell><Loader2 className="w-7 h-7 animate-spin text-terracotta" data-testid="problem-loading" /></Shell>;

  const p = data.problem;
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Header />
      <main className="flex-1 max-w-[1500px] mx-auto w-full px-4 sm:px-6 py-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink mb-4" data-testid="back-to-sheet-link">
          <ArrowLeft className="w-4 h-4" /> Back to Day {p.day}
        </Link>
        <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6">
          <div className="space-y-6 lg:max-h-[calc(100vh-150px)] lg:overflow-y-auto pr-1" data-testid="problem-workspace-left-panel">
            <ProblemInfo problem={p} />
            <HintsPanel hints={data.hints} total={p.hints_total} onReveal={reveal} />
          </div>
          <div className="flex flex-col gap-4 lg:h-[calc(100vh-150px)]" data-testid="problem-workspace-right-panel">
            <EditorToolbar language={language} setLanguage={setLanguage} running={running} onRun={run}
              onReset={() => setCode((c) => ({ ...c, [language]: starterCode(language, p.function_name, p.params) }))} />
            <div className="pm-card overflow-hidden h-[420px] lg:h-auto lg:flex-[3]" data-testid="code-editor">
              <CodeEditor language={language} value={code[language]} onRun={run}
                onChange={(v) => setCode((c) => ({ ...c, [language]: v }))} />
            </div>
            <div className="pm-card min-h-[220px] lg:flex-[2] overflow-hidden">
              <TestResults key={result?._run || 0} result={result} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function EditorToolbar({ language, setLanguage, running, onRun, onReset }) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap">
      <div className="inline-flex bg-canvas-alt rounded-full p-1" data-testid="language-select">
        {LANGUAGES.map((l) => (
          <button key={l.id} onClick={() => setLanguage(l.id)} data-testid={`language-${l.id}`}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${language === l.id ? "bg-white shadow-hard-sm text-ink" : "text-ink-muted hover:text-ink"}`}>
            {l.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button onClick={onReset} className="pm-btn-secondary px-3 py-2 text-sm inline-flex items-center gap-1.5" data-testid="reset-code-btn">
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
        <button onClick={onRun} disabled={running} className="pm-btn-primary px-5 py-2 text-sm inline-flex items-center gap-2" data-testid="run-code-btn">
          {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          Run tests
          <span className="hidden sm:inline text-[11px] opacity-75 font-mono">Ctrl+Enter</span>
        </button>
      </div>
    </div>
  );
}

function Shell({ children }) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Header />
      <div className="flex-1 flex items-center justify-center">{children}</div>
    </div>
  );
}
