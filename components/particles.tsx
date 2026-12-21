"use client";
import { useReducedMotion } from "motion/react";

/** A lightweight, deterministic field of warm firefly-like lights. */
export function Particles({
  intensity = "ambient",
}: {
  intensity?: "ambient" | "ceremony" | "reveal";
}) {
  const reduced = useReducedMotion();
  const total =
    intensity === "reveal" ? 34 : intensity === "ceremony" ? 22 : 14;
  return (
    <div
      className={`particleField particle-${intensity}${reduced ? " particleReduced" : ""}`}
      aria-hidden="true"
    >
      {Array.from({ length: total }, (_, i) => (
        <i
          key={i}
          style={
            {
              left: `${(i * 47 + 11) % 100}%`,
              top: `${(i * 31 + 7) % 100}%`,
              "--drift-x": `${((i * 23) % 64) - 32}px`,
              "--drift-y": `${-28 - ((i * 17) % 72)}px`,
              "--duration": `${5 + (i % 7) * 0.9}s`,
              "--delay": `${-(i % 11) * 0.72}s`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
