"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const photo = container.querySelector<HTMLElement>(".hero-image");
    const figure = container.querySelector<HTMLElement>(".hero-visual");
    const animations = new Set<Animation>();
    let observer: IntersectionObserver | undefined;
    let frame = 0;

    function resetPhoto() {
      cancelAnimationFrame(frame);
      photo?.style.removeProperty("--tilt-x");
      photo?.style.removeProperty("--tilt-y");
    }

    function movePhoto(event: PointerEvent) {
      if (reducedMotion.matches || !finePointer.matches || event.pointerType !== "mouse" || !figure)
        return;
      const bounds = figure.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 5;
      const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * -5;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        photo?.style.setProperty("--tilt-x", `${y}deg`);
        photo?.style.setProperty("--tilt-y", `${x}deg`);
      });
    }

    function observeSections() {
      observer?.disconnect();
      animations.forEach((animation) => animation.cancel());
      animations.clear();
      resetPhoto();
      if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const animation = entry.target.animate(
              [
                { opacity: 0, transform: "translateY(22px)" },
                { opacity: 1, transform: "translateY(0)" },
              ],
              { duration: 650, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
            );
            animations.add(animation);
            animation.onfinish = () => animations.delete(animation);
            observer?.unobserve(entry.target);
          }
        },
        { threshold: 0.12 },
      );
      container?.querySelectorAll("[data-reveal]").forEach((element) => observer?.observe(element));
    }

    observeSections();
    reducedMotion.addEventListener("change", observeSections);
    figure?.addEventListener("pointermove", movePhoto);
    figure?.addEventListener("pointerleave", resetPhoto);
    return () => {
      observer?.disconnect();
      animations.forEach((animation) => animation.cancel());
      resetPhoto();
      reducedMotion.removeEventListener("change", observeSections);
      figure?.removeEventListener("pointermove", movePhoto);
      figure?.removeEventListener("pointerleave", resetPhoto);
    };
  }, []);

  return (
    <div className="landing-page" ref={root}>
      {children}
    </div>
  );
}
