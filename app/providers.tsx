"use client";

import type { CSSProperties, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";

let browserQueryClient: QueryClient | undefined;

function getQueryClient() {
  // Keep server requests isolated and preserve the browser cache across renders.
  if (typeof window === "undefined") return new QueryClient();
  browserQueryClient ??= new QueryClient();
  return browserQueryClient;
}

// Toasts are glass like the rest of the app, and follow the system's light or
// dark setting. The blur is added in globals.css.
const toastColors = {
  "--normal-bg": "var(--glass-bg-strong)",
  "--normal-text": "var(--popover-foreground)",
  "--normal-border": "var(--glass-line)",
  "--border-radius": "1.25rem",
} as CSSProperties;

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      {children}
      <Toaster theme="system" style={toastColors} />
    </QueryClientProvider>
  );
}
