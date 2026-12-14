import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { Loader2 } from "lucide-react";
import { makeApi } from "@/lib/api";
import Dashboard from "@/pages/Dashboard";

export default function Home() {
  const { getToken, isLoaded } = useAuth();
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, profile: null });

  useEffect(() => {
    if (!isLoaded) return;
    let active = true;
    (async () => {
      try {
        const api = makeApi(getToken);
        const { data } = await api.get("/me/profile");
        if (!active) return;
        if (!data.profile) {
          navigate("/onboarding", { replace: true });
          return;
        }
        setState({ loading: false, profile: data.profile });
      } catch (e) {
        if (active) setState({ loading: false, profile: null });
      }
    })();
    return () => {
      active = false;
    };
  }, [isLoaded, getToken, navigate]);

  if (state.loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center" data-testid="home-loading">
        <Loader2 className="w-8 h-8 animate-spin text-violet2" strokeWidth={2.5} />
      </div>
    );
  }

  return <Dashboard profile={state.profile} />;
}
