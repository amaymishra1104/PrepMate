import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Show, SignIn, SignUp } from "@clerk/react";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import Header from "@/components/Header";
import Landing from "@/pages/Landing";
import Home from "@/pages/Home";
import Onboarding from "@/pages/Onboarding";
import ProblemWorkspace from "@/pages/ProblemWorkspace";
import "@/App.css";

function AuthScreen({ mode }) {
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Header />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="animate-pop-in">
          {mode === "signin" ? (
            <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
          ) : (
            <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ClerkAuthProvider>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Show when="signed-out">
                  <Landing />
                </Show>
                <Show when="signed-in">
                  <Home />
                </Show>
              </>
            }
          />
          <Route
            path="/onboarding"
            element={
              <>
                <Show when="signed-in">
                  <Onboarding />
                </Show>
                <Show when="signed-out">
                  <Navigate to="/sign-in" replace />
                </Show>
              </>
            }
          />
          <Route
            path="/problem/:id"
            element={
              <>
                <Show when="signed-in">
                  <ProblemWorkspace />
                </Show>
                <Show when="signed-out">
                  <Navigate to="/sign-in" replace />
                </Show>
              </>
            }
          />
          <Route path="/sign-in/*" element={<AuthScreen mode="signin" />} />
          <Route path="/sign-up/*" element={<AuthScreen mode="signup" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ClerkAuthProvider>
    </BrowserRouter>
  );
}
