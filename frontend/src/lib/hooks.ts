"use client";

import { useTheme } from "next-themes";
import { useEffect, useState, useSyncExternalStore } from "react";

/** False on the server and for the first picture, then true. For things only the browser knows. */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export function useMedia(query: string) {
  return useSyncExternalStore(
    (again) => {
      const m = matchMedia(query);
      m.addEventListener("change", again);
      return () => m.removeEventListener("change", again);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

/** The value after it has been still for a moment. */
export function useStill<T>(value: T, ms = 350) {
  const [still, set] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => set(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return still;
}

/** For the parts that count with colours or draw on a canvas, and so cannot read the variables of the page. */
export function useInk() {
  const dark = useTheme().resolvedTheme === "dark";
  return dark
    ? { dark, main: "#7c93ff", ink: "#eef0f7", soft: "#9ba2b7", sheet: "#12141b", well: "#1b1e29", lit: "#3a4056", go: "#7c93ff", onGo: "#0d1020", glow: "#ff7a66", amber: "#f5b34a", good: "#3ecf95" }
    : { dark, main: "#2b4bf2", ink: "#141824", soft: "#636a7c", sheet: "#ffffff", well: "#f3f4f8", lit: "#ffffff", go: "#2b4bf2", onGo: "#ffffff", glow: "#f0523d", amber: "#f5a524", good: "#12a36f" };
}
