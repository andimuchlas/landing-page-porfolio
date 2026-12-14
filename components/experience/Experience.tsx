"use client";

import { Suspense, useEffect, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { prefersReducedMotion } from "@/lib/state";

/**
 * Reduced motion: no free-running idle animation. Frames are only rendered
 * for a short window after scroll / resize so scroll-driven scenes still
 * settle into place, then the canvas sits still.
 */
function RenderOnInput() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let until = 0;
    let raf = 0;
    const pump = () => {
      invalidate();
      if (performance.now() < until) raf = requestAnimationFrame(pump);
      else raf = 0;
    };
    const kick = () => {
      until = performance.now() + 900;
      if (!raf) raf = requestAnimationFrame(pump);
    };
    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
    };
  }, [invalidate]);
  return null;
}

/**
 * Single persistent WebGL context. Every section mounts a <View>
 * (scissored region) into this canvas — no multiple GL contexts.
 */
export default function Experience({
  source,
}: {
  source: React.RefObject<HTMLDivElement | null>;
}) {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(prefersReducedMotion());
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <Canvas
        eventSource={source as React.RefObject<HTMLElement>}
        dpr={[1, 1.75]}
        frameloop={reduced ? "demand" : "always"}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        camera={{ fov: 45, position: [0, 0, 8], near: 0.1, far: 160 }}
      >
        {reduced && <RenderOnInput />}
        <Suspense fallback={null}>
          <View.Port />
        </Suspense>
      </Canvas>
    </div>
  );
}
