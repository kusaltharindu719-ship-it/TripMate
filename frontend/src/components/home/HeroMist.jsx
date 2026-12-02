import "../../styles/hero-mist.css";

export default function HeroMist() {
  return (
    <div className="wall-hero-mist" aria-hidden="true">
      <span className="wall-mist-layer wall-mist-distant" />
      <span className="wall-mist-layer wall-mist-middle" />
      <span className="wall-mist-layer wall-mist-near" />
    </div>
  );
}
