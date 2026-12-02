import "../../styles/cinematic-wordmark.css";

const wordmark = "TRIPMATE";

export default function CinematicWordmark() {
  return (
    <>
      <div className="wall-wordmark-scene" aria-hidden="true">
        <div className="wall-wordmark">{wordmark}</div>
      </div>
      <div className="wall-wordmark-scene wall-wordmark-scene-outline" aria-hidden="true">
        <div className="wall-wordmark wall-wordmark-outline">{wordmark}</div>
      </div>
    </>
  );
}
