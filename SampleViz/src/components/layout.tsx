import { Suspense, useEffect } from "react";
import { Outlet, useSearchParams } from "react-router";
import { toast } from "../hooks/use-toast";
import { ConfirmProvider } from "./confirm-provider";
import { Toaster } from "./lightswind/toaster";
import { Navbar } from "./navbar";

// A login that was cancelled or refused comes back to the page with ?error=...
function useLoginErrorToast() {
  const [searchParams, setSearchParams] = useSearchParams();
  const error = searchParams.get("error");
  useEffect(() => {
    if (!error) return;
    toast.destructive({ title: "You're not logged in", description: "The Google login didn't finish. You can try again." });
    setSearchParams(
      (params) => {
        params.delete("error");
        params.delete("error_description");
        return params;
      },
      { replace: true },
    );
  }, [error, setSearchParams]);
}

export function Layout() {
  useLoginErrorToast();
  return (
    <ConfirmProvider>
      <div className="min-h-screen bg-slate-950 text-slate-100 inter">
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Navbar />
        <main id="main" tabIndex={-1}>
          <Suspense fallback={null}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="border-t border-slate-800/70">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-sm text-slate-400 sm:flex-row sm:justify-between sm:px-6 lg:px-8">
            <p>SampleViz visualizes how songs sample, interpolate and parody each other.</p>
            <p>
              Song data from Spotify. Not affiliated with Spotify. Graphs drawn with{" "}
              <a href="https://reactflow.dev" className="inline-block py-1 text-slate-300 underline underline-offset-2 hover:text-slate-50">
                React Flow
              </a>
              .
            </p>
          </div>
        </footer>
      </div>
      <Toaster position="top-right" />
    </ConfirmProvider>
  );
}
