import { Component, lazy, Suspense, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const GlobeScene = lazy(() => import("./GlobeScene"));
const OrbScene = lazy(() => import("./OrbScene"));

/** If WebGL is unavailable, fall back to a static gradient instead of crashing. */
class GLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Fallback({ className }: { className?: string }) {
  return (
    <div className={cn("relative h-full w-full", className)}>
      <div className="absolute left-1/2 top-1/2 h-[70%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,hsl(var(--primary)/0.55),hsl(var(--success)/0.15)_55%,transparent_70%)] blur-sm" />
    </div>
  );
}

export function Globe3D({ variant = "hero", className }: { variant?: "hero" | "auth"; className?: string }) {
  return (
    <div className={cn("h-full w-full", className)}>
      <GLBoundary fallback={<Fallback />}>
        <Suspense fallback={<Fallback className="animate-pulse" />}>
          <GlobeScene variant={variant} />
        </Suspense>
      </GLBoundary>
    </div>
  );
}

export function Orb3D({ positive, className }: { positive?: boolean; className?: string }) {
  return (
    <div className={cn("h-full w-full", className)}>
      <GLBoundary fallback={<Fallback />}>
        <Suspense fallback={<Fallback className="animate-pulse" />}>
          <OrbScene positive={positive} />
        </Suspense>
      </GLBoundary>
    </div>
  );
}
