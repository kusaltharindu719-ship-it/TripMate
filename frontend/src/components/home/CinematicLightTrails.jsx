/**
 * Decorative multi-layer golden & electric-blue light orbits framing the
 * Sigiriya sunset slope without obscuring the monolith or horizon sun.
 */
export default function CinematicLightTrails() {
  return (
    <svg
      className="tm-orbits"
      viewBox="0 0 880 480"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tm-orbit-gold" x1="0%" y1="60%" x2="100%" y2="20%">
          <stop offset="0%" stopColor="#ff9c42" stopOpacity="0" />
          <stop offset="30%" stopColor="#ffb866" stopOpacity="0.88" />
          <stop offset="68%" stopColor="#ffe7b3" stopOpacity="0.96" />
          <stop offset="100%" stopColor="#ff9c42" stopOpacity="0.06" />
        </linearGradient>

        <linearGradient id="tm-orbit-blue" x1="15%" y1="80%" x2="90%" y2="30%">
          <stop offset="0%" stopColor="#4ca9ff" stopOpacity="0" />
          <stop offset="48%" stopColor="#85cbff" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#4ca9ff" stopOpacity="0" />
        </linearGradient>

        <filter id="tm-orbit-halo" x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="11" />
        </filter>

        <filter id="tm-orbit-soft" x="-20%" y="-35%" width="140%" height="170%">
          <feGaussianBlur stdDeviation="3.4" />
        </filter>

        <path
          id="tm-arc-primary"
          pathLength="100"
          d="M 10 340 C 145 452 720 436 820 278 C 875 190 735 162 560 198"
        />
        <path
          id="tm-arc-inner"
          pathLength="100"
          d="M 92 356 C 218 424 705 394 780 272 C 818 210 695 194 615 218"
        />
        <path
          id="tm-arc-blue"
          pathLength="100"
          d="M 38 380 C 180 448 595 462 728 366 C 778 330 798 298 810 262"
        />
      </defs>

      <use href="#tm-arc-primary" className="tm-orbit-halo" />
      <use href="#tm-arc-primary" className="tm-orbit-bloom" />
      <use href="#tm-arc-primary" className="tm-orbit-gold" />
      <use href="#tm-arc-inner" className="tm-orbit-gold tm-orbit-secondary" />
      <use href="#tm-arc-blue" className="tm-orbit-blue" />
      <use href="#tm-arc-primary" className="tm-orbit-spark tm-spark-gold" />
      <use href="#tm-arc-blue" className="tm-orbit-spark tm-spark-blue" />
    </svg>
  );
}
