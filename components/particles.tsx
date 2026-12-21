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

/** A one-shot burst that radiates from the winner's portrait or name. */
export function WinnerBurst() {
  return (
    <div className="winnerBurst" aria-hidden="true">
      {Array.from({ length: 44 }, (_, i) => {
        const angle = (i * 137.508 * Math.PI) / 180;
        const distance = 0.45 + ((i * 17) % 55) / 100;
        return (
          <span
            key={i}
            style={
              {
                "--burst-x": `${Math.cos(angle) * distance * 48}vw`,
                "--burst-y": `${Math.sin(angle) * distance * 45}svh`,
                "--burst-delay": `${(i % 7) * 0.055}s`,
                "--burst-size": `${2 + (i % 3)}px`,
                "--burst-duration": `${1.25 + (i % 5) * 0.22}s`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
