"use client";

import { useEffect, useRef } from "react";
import { BrandLoader } from "@/components/ui/brand-loader";

export function LandingIntro() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = root.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!overlay || reducedMotion.matches) return;

    // Reset after effect cleanup when React reactivates a cached landing page.
    overlay.hidden = false;
    const animation = overlay.animate(
      [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }],
      { duration: 2400, easing: "ease-in-out", fill: "forwards" },
    );

    const dismiss = () => {
      overlay.hidden = true;
      animation.cancel();
    };

    void animation.finished.then(dismiss, () => {});
    function onMotionChange() {
      if (reducedMotion.matches) dismiss();
    }
    reducedMotion.addEventListener("change", onMotionChange);

    return () => {
      reducedMotion.removeEventListener("change", onMotionChange);
      dismiss();
    };
  }, []);

  return (
    <>
      <noscript>
        <style>{`.landing-intro { display: none !important; }`}</style>
      </noscript>
      <div className="landing-intro" ref={root} aria-hidden="true">
        <BrandLoader label="Selamat datang di Shafwah" />
      </div>
    </>
  );
}
