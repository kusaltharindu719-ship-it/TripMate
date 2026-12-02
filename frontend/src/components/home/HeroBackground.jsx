import { useEffect, useRef, useState } from "react";
import { HERO_MEDIA } from "../../data/homeContent";

/**
 * Preserves the original Sigiriya live video wallpaper color, highlights,
 * sunset sky, and mountain mist without any global filters or washouts.
 */
export default function HeroBackground({ heroRef, motion, reduced }) {
  const videoRef = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const hero = heroRef.current;
    if (!video || !hero) return;

    if (!motion || reduced || videoFailed) {
      video.pause();
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(hero);
    video.play().catch(() => {});

    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [heroRef, motion, reduced, videoFailed]);

  return (
    <div className="tm-hero-media" aria-hidden="true">
      <img
        className="tm-hero-poster"
        src={HERO_MEDIA.poster}
        alt=""
        fetchPriority="high"
        decoding="async"
      />
      {!reduced && !videoFailed && (
        <video
          ref={videoRef}
          className="tm-hero-video"
          autoPlay={motion}
          loop
          muted
          playsInline
          preload="metadata"
          poster={HERO_MEDIA.poster}
          src={HERO_MEDIA.video}
          onError={() => setVideoFailed(true)}
        />
      )}
      <div className="tm-hero-bottom-edge" />
    </div>
  );
}
