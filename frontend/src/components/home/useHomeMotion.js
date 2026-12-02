import { useEffect } from "react";

/**
 * Coordinates GSAP entrance animations, floating glass subtle motion,
 * and scroll-triggered section reveals without trapping vertical scroll
 * or leaving elements permanently invisible when motion is reduced/paused.
 */
export default function useHomeMotion(rootRef, motionActive) {
  useEffect(() => {
    if (!motionActive || !rootRef.current) return undefined;

    let context;
    let cancelled = false;

    async function initMotion() {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);

      if (cancelled || !rootRef.current) return;
      gsap.registerPlugin(ScrollTrigger);

      context = gsap.context(() => {
        const media = gsap.matchMedia();

        media.add("(prefers-reduced-motion: no-preference)", () => {
          // 1. Coordinated Hero Entrance
          const heroTl = gsap.timeline({ defaults: { ease: "power3.out", clearProps: "transform" } });
          heroTl
            .from(".tm-hero-copy > *", {
              y: 18,
              opacity: 0,
              duration: 0.65,
              stagger: 0.08,
            })
            .from(
              ".tm-glass",
              {
                y: 22,
                opacity: 0,
                duration: 0.7,
                stagger: 0.07,
              },
              "-=0.45"
            )
            .from(
              ".tm-planner-shell",
              {
                y: 20,
                opacity: 0,
                duration: 0.68,
              },
              "-=0.48"
            );

          // 2. Popular Destinations reveal
          gsap.from(".tm-dest-card", {
            y: 26,
            opacity: 0,
            duration: 0.65,
            stagger: 0.08,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: ".tm-destinations",
              start: "top 84%",
              once: true,
            },
          });

          // 3. Immersive Experiences reveal
          gsap.from(".tm-exp-card", {
            y: 28,
            opacity: 0,
            duration: 0.65,
            stagger: 0.09,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: ".tm-experiences",
              start: "top 84%",
              once: true,
            },
          });

          // 4. Platform Benefits reveal
          gsap.from(".tm-benefit-card", {
            y: 24,
            opacity: 0,
            duration: 0.62,
            stagger: 0.1,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: ".tm-benefits",
              start: "top 85%",
              once: true,
            },
          });

          // 5. Final CTA banner reveal
          gsap.from(".tm-cta-banner", {
            y: 26,
            opacity: 0,
            duration: 0.7,
            ease: "power2.out",
            clearProps: "transform",
            scrollTrigger: {
              trigger: ".tm-cta-section",
              start: "top 88%",
              once: true,
            },
          });
        });
      }, rootRef);
    }

    initMotion();

    return () => {
      cancelled = true;
      if (context) context.revert();
    };
  }, [rootRef, motionActive]);
}
