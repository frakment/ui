"use client";

import type { ReactNode } from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const MobileNavOpenContext = createContext<(open: boolean) => void>(() => {});
const mobileNavExitDuration = 350;

export function useMobileNavOpenChange() {
  return useContext(MobileNavOpenContext);
}

export function HeaderFrame({ children }: { children: ReactNode }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const mobileNavCloseTimer = useRef<number | undefined>(undefined);

  const handleMobileNavOpenChange = useCallback((open: boolean) => {
    if (mobileNavCloseTimer.current !== undefined) {
      window.clearTimeout(mobileNavCloseTimer.current);
      mobileNavCloseTimer.current = undefined;
    }
    if (open) {
      setIsMobileNavOpen(true);
      return;
    }
    mobileNavCloseTimer.current = window.setTimeout(() => {
      setIsMobileNavOpen(false);
      mobileNavCloseTimer.current = undefined;
    }, mobileNavExitDuration + 25);
  }, []);

  useEffect(
    () => () => {
      if (mobileNavCloseTimer.current !== undefined) {
        window.clearTimeout(mobileNavCloseTimer.current);
      }
    },
    []
  );

  useEffect(() => {
    const updateScrollState = () => setIsScrolled(window.scrollY > 100);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);

  const headerClassName = isMobileNavOpen
    ? "sticky top-0 z-[2147483647] w-full border-0 bg-transparent transition-none"
    : `sticky top-0 z-50 w-full border-0 transition-[background-color,backdrop-filter] duration-300 ease-in-out ${
        isScrolled ? "bg-(--site-canvas)" : "bg-transparent"
      }`;

  return (
    <header
      className={headerClassName}
      style={{ viewTransitionName: "site-header" }}
    >
      <MobileNavOpenContext.Provider value={handleMobileNavOpenChange}>
        {children}
      </MobileNavOpenContext.Provider>
    </header>
  );
}
