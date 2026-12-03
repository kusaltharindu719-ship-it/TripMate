import { useEffect, useRef } from "react";

export default function useDiscoveryReveal(reducedMotion) {
  const ref = useRef(null);

  useEffect(() => {
    const section = ref.current;
    if (reducedMotion || !section || !("IntersectionObserver" in window)) return;

    let mounted = true;
    let tween;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const { default: gsap } = await import("gsap").catch(() => ({}));
      if (!mounted || !gsap || section.contains(document.activeElement)) return;
      tween = gsap.from(section.querySelectorAll("[data-discovery-reveal]"), {
        opacity: 0.55,
        y: 14,
        duration: 0.52,
        stagger: 0.07,
        ease: "power2.out",
        clearProps: "opacity,transform",
      });
    }, { threshold: 0.16 });
    observer.observe(section);

    return () => {
      mounted = false;
      observer.disconnect();
      tween?.revert();
    };
  }, [reducedMotion]);

  return ref;
}
