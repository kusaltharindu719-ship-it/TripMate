import { useState } from "react";

/**
 * Renders an authentic photographic asset with lazy loading when available,
 * and falls back seamlessly to a thematic layered illustration/gradient surface
 * when a custom image is not yet supplied or fails to load.
 */
function FallbackScene({ kind }) {
  if (kind === "kandy") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-kandy-sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0e1e36" />
            <stop offset="55%" stopColor="#1b3557" />
            <stop offset="100%" stopColor="#854d1e" />
          </linearGradient>
        </defs>
        <rect width="400" height="500" fill="url(#tm-kandy-sky)" />
        <circle cx="305" cy="140" r="64" fill="#ffb35c" opacity="0.22" />
        <path d="M0 300 Q95 255 210 278 T400 265 V500 H0 Z" fill="#0c1c30" opacity="0.7" />
        <path d="M125 270 L200 220 L275 270 Z M148 270 V308 H252 V270" fill="#ffd080" opacity="0.28" />
        <path d="M0 315 H400 V500 H0 Z" fill="#07121f" opacity="0.75" />
        <ellipse cx="200" cy="365" rx="135" ry="12" fill="#4ca9ff" opacity="0.22" />
      </svg>
    );
  }

  if (kind === "galle") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-galle-sky" x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#102542" />
            <stop offset="55%" stopColor="#1d4469" />
            <stop offset="100%" stopColor="#c4712f" />
          </linearGradient>
        </defs>
        <rect width="400" height="500" fill="url(#tm-galle-sky)" />
        <circle cx="96" cy="245" r="56" fill="#ffd080" opacity="0.26" />
        <path d="M0 328 H400 V500 H0 Z" fill="#0a1c31" />
        <path d="M238 148 H262 L272 285 H228 Z" fill="#f5f7fa" opacity="0.28" />
        <circle cx="250" cy="144" r="16" fill="#ffd080" opacity="0.65" />
        <path d="M0 285 H310 L345 328 H0 Z" fill="#0f253d" opacity="0.82" />
      </svg>
    );
  }

  if (kind === "wildlife") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-safari" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#12213a" />
            <stop offset="52%" stopColor="#354656" />
            <stop offset="100%" stopColor="#c87429" />
          </linearGradient>
        </defs>
        <rect width="480" height="360" fill="url(#tm-safari)" />
        <circle cx="355" cy="135" r="68" fill="#ffb861" opacity="0.28" />
        <path d="M0 245 Q130 212 270 232 T480 215 V360 H0 Z" fill="#0c1727" opacity="0.72" />
        <path d="M28 196 Q110 142 205 186 M115 162 V246" stroke="#08121f" strokeWidth="5" fill="none" opacity="0.55" />
      </svg>
    );
  }

  if (kind === "tea") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-tea" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f273c" />
            <stop offset="55%" stopColor="#1b434b" />
            <stop offset="100%" stopColor="#4c8c72" />
          </linearGradient>
        </defs>
        <rect width="480" height="360" fill="url(#tm-tea)" />
        <circle cx="360" cy="88" r="70" fill="#ffd080" opacity="0.18" />
        <path d="M0 190 Q150 130 310 185 T480 155 V360 H0 Z" fill="#10303a" opacity="0.7" />
        <path d="M0 240 Q180 185 360 232 T480 220 V360 H0 Z" fill="#091d28" opacity="0.88" />
      </svg>
    );
  }

  if (kind === "surf") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-surf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0b1f3b" />
            <stop offset="55%" stopColor="#195985" />
            <stop offset="100%" stopColor="#eb8d3c" />
          </linearGradient>
        </defs>
        <rect width="480" height="360" fill="url(#tm-surf)" />
        <circle cx="370" cy="150" r="62" fill="#ffd080" opacity="0.28" />
        <path d="M0 218 Q120 190 250 225 T480 205 V360 H0 Z" fill="#0d2a49" opacity="0.85" />
        <path d="M0 264 Q160 238 320 264 T480 252" stroke="#4ca9ff" strokeWidth="2.5" fill="none" opacity="0.45" />
      </svg>
    );
  }

  if (kind === "heritage") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-heritage" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#101d34" />
            <stop offset="60%" stopColor="#263b5e" />
            <stop offset="100%" stopColor="#ba6c28" />
          </linearGradient>
        </defs>
        <rect width="480" height="360" fill="url(#tm-heritage)" />
        <circle cx="240" cy="215" r="76" fill="#ffd080" opacity="0.16" />
        <path d="M168 250 A72 72 0 0 1 312 250 Z" fill="#f5f7fa" opacity="0.2" />
        <rect x="234" y="135" width="12" height="44" rx="4" fill="#ffd080" opacity="0.45" />
        <rect x="0" y="250" width="480" height="110" fill="#08121f" opacity="0.78" />
      </svg>
    );
  }

  if (kind === "transport") {
    return (
      <svg className="tm-fallback-art" viewBox="0 0 400 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="tm-ride" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0c2038" />
            <stop offset="55%" stopColor="#183f66" />
            <stop offset="100%" stopColor="#cf7832" />
          </linearGradient>
        </defs>
        <rect width="400" height="220" fill="url(#tm-ride)" />
        <path d="M0 140 Q140 100 280 132 T400 112 V220 H0 Z" fill="#081526" opacity="0.8" />
        <path d="M55 220 C140 170 210 158 295 138" stroke="#ffd080" strokeWidth="2.5" strokeDasharray="7 8" fill="none" opacity="0.55" />
      </svg>
    );
  }

  return (
    <svg className="tm-fallback-art" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="tm-cta-bg" x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0%" stopColor="#081426" />
          <stop offset="48%" stopColor="#163459" />
          <stop offset="82%" stopColor="#994b21" />
          <stop offset="100%" stopColor="#ffb357" />
        </linearGradient>
      </defs>
      <rect width="1200" height="420" fill="url(#tm-cta-bg)" />
      <circle cx="940" cy="215" r="145" fill="#ffd080" opacity="0.24" />
      <path d="M0 285 Q320 245 640 280 T1200 265 V420 H0 Z" fill="#071220" opacity="0.72" />
      <path d="M0 328 Q350 306 700 326 T1200 315" stroke="#4ca9ff" strokeWidth="2" fill="none" opacity="0.35" />
    </svg>
  );
}

export default function MediaFrame({
  src,
  alt = "",
  fallbackKind = "default",
  className = "",
  lazy = true,
  expectedAsset = "",
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div
      className={`tm-media-frame ${className}`.trim()}
      data-expected-asset={!showImage && expectedAsset ? expectedAsset : undefined}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading={lazy ? "lazy" : "eager"}
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <FallbackScene kind={fallbackKind} />
      )}
    </div>
  );
}
