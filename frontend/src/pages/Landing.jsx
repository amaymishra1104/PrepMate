import { useNavigate } from "react-router-dom";
import { SignUpButton, SignInButton } from "@clerk/react";
import { motion } from "framer-motion";
import { Zap, CheckCircle2, Code2, Calendar, Target, Sparkles } from "lucide-react";
import Header from "@/components/Header";

const HERO_IMG =
  "https://images.unsplash.com/photo-1543269664-02e941c052f7?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NTZ8MHwxfHNlYXJjaHwxfHxoYXBweSUyMGNvbGxlZ2UlMjBzdHVkZW50JTIwbGFwdG9wfGVufDB8fHx8MTc5NzIzMTY3OHww&ixlib=rb-4.1.0&q=80&w=1400";

const FEATURES = [
  { icon: Target, title: "Personalized plan", text: "Built from your target role, timeline & topic strengths." },
  { icon: CheckCircle2, title: "LLM-verified problems", text: "Every problem is tested against a reference solution." },
  { icon: Calendar, title: "Day-by-day sheet", text: "A clear path from today to interview day." },
  { icon: Code2, title: "Full problem schema", text: "Statement, examples, constraints, test cases & patterns." },
];

export default function Landing() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Header />
      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-20 pb-16">
          <div className="grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="inline-flex items-center gap-2 bg-mint/20 border border-warm-border rounded-full px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider shadow-hard-sm mb-6">
                <Sparkles className="w-4 h-4" strokeWidth={2.5} /> 100% Free for Students
              </span>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-none mb-6">
                Crack your coding interview with a plan built{" "}
                <span className="bg-sunshine px-2 border border-warm-border inline-block rotate-[-1deg] rounded-lg">
                  just for you
                </span>
              </h1>
              <p className="text-lg text-ink-muted max-w-xl mb-8 leading-relaxed">
                PrepMate turns your goal, timeline and strengths into a day-by-day DSA sheet —
                every problem verified by running a real reference solution against its test cases.
              </p>
              <div className="flex flex-wrap gap-4">
                <SignUpButton>
                  <button className="pm-btn-primary px-7 py-3.5 text-lg flex items-center gap-2" data-testid="landing-get-started-btn">
                    <Zap className="w-5 h-5" strokeWidth={2.5} /> Build My Prep Plan
                  </button>
                </SignUpButton>
                <SignInButton>
                  <button className="pm-btn-secondary px-7 py-3.5 text-lg" data-testid="landing-signin-btn">
                    I already have an account
                  </button>
                </SignInButton>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96, rotate: 2 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <div className="pm-card overflow-hidden shadow-hard-xl">
                <img src={HERO_IMG} alt="Student studying coding" className="w-full h-[340px] sm:h-[420px] object-cover" />
              </div>
              <div className="absolute -bottom-5 -left-4 bg-coral text-white border border-warm-border rounded-xl px-4 py-2 font-mono text-sm font-bold shadow-hard rotate-[-3deg]">
                Day 1 → Interview Day
              </div>
              <div className="absolute -top-4 -right-3 bg-violet2 text-white border border-warm-border rounded-xl px-4 py-2 font-mono text-sm font-bold shadow-hard rotate-[4deg]">
                ✓ Tests passed
              </div>
            </motion.div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-24">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {FEATURES.map((f, i) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08, duration: 0.4 }}
                className="pm-card p-6"
              >
                <span className="flex items-center justify-center w-11 h-11 bg-canvas-alt border border-warm-border rounded-xl mb-4">
                  <f.icon className="w-5 h-5" strokeWidth={2.5} />
                </span>
                <h3 className="font-display font-bold text-lg mb-1">{f.title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{f.text}</p>
              </motion.div>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-warm-border-strong py-6 text-center text-sm text-ink-muted font-medium">
        PrepMate — Placement Ready 2026
      </footer>
    </div>
  );
}
