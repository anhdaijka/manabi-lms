"use client";

import { ThemeProvider, useTheme } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import { StudyAtmosphereProvider } from "@/components/atmosphere/study-atmosphere-provider";
import { PixelBackdropLayer } from "@/components/atmosphere/pixel-backdrop";
import { FloatingStudyDock } from "@/components/atmosphere/floating-study-dock";
import { HandwritingScratchpad } from "@/components/atmosphere/handwriting-scratchpad";
import { ShortcutsModal } from "@/components/atmosphere/shortcuts-modal";

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return (
    <Toaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      richColors
      position="top-right"
    />
  );
}

export function RootProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
    >
      <StudyAtmosphereProvider>
        <PixelBackdropLayer />
        <div className="relative z-10 flex min-h-full flex-1 flex-col">
          {children}
        </div>
        <FloatingStudyDock />
        <HandwritingScratchpad />
        <ShortcutsModal />
        <ThemedToaster />
      </StudyAtmosphereProvider>
    </ThemeProvider>
  );
}
