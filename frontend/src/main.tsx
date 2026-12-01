import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { AppToaster } from "@/components/app-toaster";
import { SessionProvider } from "@/features/auth/session";
import { App } from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <App />
        <AppToaster />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
);
