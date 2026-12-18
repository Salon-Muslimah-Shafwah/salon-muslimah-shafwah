import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { ErrorBoundary } from "@/components/error-boundary";
import { AppToaster } from "@/components/app-toaster";
import { SessionProvider } from "@/features/auth/session";
import { App } from "./App";
import "./index.css";

const root = document.getElementById("root")!;
const intro = document.getElementById("startup-loader");

createRoot(root).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
        <AppToaster />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);

// Keep the refresh intro visible long enough for the emblem to resolve, while React loads behind it.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
window.setTimeout(
  () => {
    root.inert = false;
    if (!intro) return;
    if (reducedMotion) {
      intro.remove();
      return;
    }
    intro.style.pointerEvents = "none";
    intro
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 320,
        easing: "ease-out",
        fill: "both",
      })
      .finished.finally(() => intro.remove());
  },
  reducedMotion ? 0 : Math.max(0, 1150 - performance.now()),
);
