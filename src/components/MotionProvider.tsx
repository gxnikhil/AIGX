"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

type MotionPref = "auto" | "on" | "off";

interface MotionContextValue {
  reducedMotion: boolean;
  osReduced: boolean;
  needsExplicitEnable: boolean;
  toggleMotion: () => void;
  enableMotion: () => void;
}

const MotionContext = createContext<MotionContextValue>({
  reducedMotion: false,
  osReduced: false,
  needsExplicitEnable: false,
  toggleMotion: () => {},
  enableMotion: () => {},
});

const STORAGE_KEY = "aigx-motion-pref";

export function useMotion() {
  return useContext(MotionContext);
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [osReduced, setOsReduced] = useState(false);
  const [pref, setPref] = useState<MotionPref>("auto");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setOsReduced(mq.matches);

    const saved = window.localStorage.getItem(STORAGE_KEY) as MotionPref | null;
    if (saved === "on" || saved === "off" || saved === "auto") {
      setPref(saved);
    }
    setMounted(true);

    const onChange = (e: MediaQueryListEvent) => setOsReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const reducedMotion =
    pref === "off" || (pref === "auto" && osReduced);
  const needsExplicitEnable = mounted && osReduced && pref === "auto";

  const enableMotion = useCallback(() => {
    setPref("on");
    window.localStorage.setItem(STORAGE_KEY, "on");
  }, []);

  const toggleMotion = useCallback(() => {
    setPref((current) => {
      const currentlyReduced =
        current === "off" || (current === "auto" && osReduced);
      const next: MotionPref = currentlyReduced ? "on" : "off";
      window.localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, [osReduced]);

  useEffect(() => {
    if (!mounted || reducedMotion) {
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      touchMultiplier: 1.2,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [mounted, reducedMotion]);

  return (
    <MotionContext.Provider
      value={{
        reducedMotion,
        osReduced,
        needsExplicitEnable,
        toggleMotion,
        enableMotion,
      }}
    >
      {children}
    </MotionContext.Provider>
  );
}
