import { Link, useNavigate } from "react-router-dom";
import { Show, SignInButton, UserButton } from "@clerk/react";
import { Zap, Flame } from "lucide-react";

export default function Header({ streak = null }) {
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-50 bg-canvas/90 backdrop-blur-md border-b border-warm-border-strong px-4 sm:px-8 py-3.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 group"
          data-testid="header-logo"
        >
          <span className="flex items-center justify-center w-9 h-9 bg-sunshine border border-warm-border rounded-xl shadow-hard-sm group-hover:rotate-6 transition-transform">
            <Zap className="w-5 h-5 text-ink" strokeWidth={2.5} />
          </span>
          <span className="font-display font-extrabold text-xl tracking-tight">
            PrepMate
          </span>
          <span className="hidden sm:inline-block text-[10px] font-mono font-bold uppercase tracking-widest bg-violet2 text-white px-2 py-0.5 rounded-full border border-warm-border">
            Student
          </span>
        </button>

        <div className="flex items-center gap-3">
          {streak !== null && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 bg-sunshine border border-warm-border rounded-full px-3 py-1 font-mono text-xs font-bold shadow-hard-sm"
              data-testid="header-streak-badge"
            >
              <Flame className="w-4 h-4 text-coral" strokeWidth={2.5} />
              {streak} Day Streak
            </span>
          )}
          <Show when="signed-out">
            <SignInButton>
              <button
                className="pm-btn-primary px-5 py-2"
                data-testid="header-auth-button"
              >
                Sign In
              </button>
            </SignInButton>
          </Show>
          <Show when="signed-in">
            <div
              className="border border-warm-border rounded-full p-0.5 shadow-hard-sm bg-white"
              data-testid="header-user-button"
            >
              <UserButton afterSignOutUrl="/" />
            </div>
          </Show>
        </div>
      </div>
    </header>
  );
}
