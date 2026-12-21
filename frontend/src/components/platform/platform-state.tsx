"use client";

import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from "react";

import { DEMO_HOSPITALS, type Hospital } from "@/lib/platform-demo";

type PlatformState = {
  hospitals: Hospital[];
  setActive: (id: string, active: boolean) => void;
};

const Context = createContext<PlatformState | null>(null);

/** Holds the hospital list for the console, so a switch made on one screen shows on all. */
export function PlatformProvider({ children }: { children: ReactNode }) {
  const [hospitals, setHospitals] = useState<Hospital[]>(DEMO_HOSPITALS);
  const setActive = useCallback((id: string, active: boolean) => {
    setHospitals((list) => list.map((h) => (h.id === id ? { ...h, active } : h)));
  }, []);
  const value = useMemo(() => ({ hospitals, setActive }), [hospitals, setActive]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePlatform(): PlatformState {
  const value = useContext(Context);
  if (!value) throw new Error("usePlatform must be used inside PlatformProvider");
  return value;
}
