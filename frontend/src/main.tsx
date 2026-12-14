import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { ErrorBoundary } from "@/components/error-boundary";
import { AppToaster } from "@/components/app-toaster";
import { SessionProvider } from "@/features/auth/session";
import { App } from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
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
