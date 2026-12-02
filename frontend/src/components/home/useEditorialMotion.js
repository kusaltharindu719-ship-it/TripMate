import { useEffect, useRef } from "react";

export default function useEditorialMotion(reducedMotion) {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    if (reducedMotion || !root) return;
    let mounted = true;
    let context;

    Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      .then(([{ default: gsap }, { ScrollTrigger }]) => {
        if (!mounted) return;
        gsap.registerPlugin(ScrollTrigger);
        context = gsap.context(() => {
          root.querySelectorAll("[data-editorial-scene]").forEach(scene => {
            const entrance = gsap.timeline({ scrollTrigger: { trigger: scene, start: "top 86%", once: true } });
            const headings = scene.querySelectorAll("[data-editorial-mask]");
            const photos = scene.querySelectorAll("[data-editorial-enter]");
            const copy = scene.querySelectorAll("[data-editorial-copy]");
            if (headings.length) entrance.from(headings, { yPercent: 105, duration: .82, stagger: .09, ease: "power3.out", clearProps: "transform" }, 0);
            if (photos.length) entrance.from(photos, { opacity: .36, y: 24, duration: .75, stagger: .09, ease: "power2.out", clearProps: "opacity,transform" }, .1);
            if (copy.length) entrance.from(copy, { opacity: .35, y: 12, duration: .6, stagger: .08, clearProps: "opacity,transform" }, .18);
            scene.querySelectorAll("[data-editorial-parallax]").forEach(image => {
              gsap.fromTo(image, { yPercent: -3 }, {
                yPercent: 3, ease: "none",
                scrollTrigger: { trigger: image.parentElement, start: "top bottom", end: "bottom top", scrub: .5 },
              });
            });
            const path = scene.querySelector("[data-journey-mask]");
            if (path) {
              entrance.fromTo(path, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut" }, .22)
                .from(scene.querySelectorAll("[data-journey-pin]"), { opacity: .25, y: 5, duration: .24, stagger: .18, clearProps: "opacity,transform" }, .34);
            }
          });
        }, root);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      context?.revert();
    };
  }, [reducedMotion]);

  return ref;
}
