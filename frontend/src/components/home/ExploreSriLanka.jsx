import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { islandDestinations } from "../../data/islandDestinations";
import HomeIcon from "./HomeIcons";
import MediaFrame from "./MediaFrame";
import "../../styles/explore-sri-lanka.css";

const destinations = ["ella", "mirissa", "sigiriya", "kandy", "nuwara-eliya", "yala"]
  .map(id => islandDestinations.find(place => place.id === id));
const introduction = "Ride the hill-country railway across Ella’s Nine Arches Bridge. The line winds through tea country, cloud-draped ridges and forested mountain passes, with views of the valleys below.";
const wrap = index => (index + destinations.length) % destinations.length;

export default function ExploreSriLanka({ onSelectDestination, reducedMotion }) {
  const [active, setActive] = useState(0);
  const [wallpaper, setWallpaper] = useState(0);
  const [hasSelected, setHasSelected] = useState(false);
  const section = useRef(null);
  const rail = useRef(null);
  const copy = useRef(null);
  const word = useRef(null);
  const running = useRef(false);
  const motion = useRef(null);
  const work = useRef(null);
  const stagedImage = useRef(null);
  const mounted = useRef(false);
  const place = destinations[active];
  const backdrop = destinations[wallpaper];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      work.current?.kill();
      stagedImage.current?.remove();
    };
  }, []);

  useEffect(() => {
    if (reducedMotion) work.current?.progress(1);
    else motion.current ||= import("gsap").then(module => module.default).catch(() => null);
  }, [reducedMotion]);

  useEffect(() => {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = destinations[wrap(active + 1)].photo;
    image.decode().catch(() => {});
  }, [active]);

  async function select(index) {
    const next = wrap(index);
    if (next === active || running.current) return;

    function renderNext() {
      setHasSelected(true);
      setActive(next);
    }

    if (reducedMotion) {
      renderNext();
      setWallpaper(next);
      rail.current.scrollLeft = 0;
      return;
    }

    running.current = true;
    const gsap = await motion.current;
    if (!mounted.current) return;
    const track = rail.current;
    const card = track.querySelector(`[data-destination="${next}"]`);
    if (!gsap || !card || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      renderNext();
      setWallpaper(next);
      track.scrollLeft = 0;
      running.current = false;
      return;
    }

    const thumbnail = card.querySelector("img");
    if (thumbnail) {
      thumbnail.loading = "eager";
      await thumbnail.decode().catch(() => {});
    }
    if (!mounted.current) return;

    const viewport = track.getBoundingClientRect();
    const target = card.getBoundingClientRect();
    if (target.right > viewport.right || target.left < viewport.left) {
      const left = Math.max(0, Math.min(track.scrollWidth - track.clientWidth,
        track.scrollLeft + target.right - viewport.right + 8));
      await new Promise(resolve => {
        work.current = gsap.to(track, { scrollLeft: left, duration: .24, ease: "power2.out", onComplete: resolve });
      });
    }
    if (!mounted.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      renderNext();
      setWallpaper(next);
      track.scrollLeft = 0;
      running.current = false;
      return;
    }

    const bounds = section.current.getBoundingClientRect();
    const source = card.getBoundingClientRect();
    const oldCards = new Map(Array.from(track.children, item => [item.dataset.destination, item.getBoundingClientRect()]));
    const sourceCopy = Array.from(card.querySelectorAll(".island-explore-card-copy > *"), element => ({
      rect: element.getBoundingClientRect(),
      size: parseFloat(getComputedStyle(element).fontSize),
    }));
    const restoreFocus = card.contains(document.activeElement);
    const image = card.querySelector(".island-explore-media").cloneNode(true);
    image.classList.add("island-explore-flight");
    stagedImage.current = image;
    section.current.append(image);

    gsap.set(image, {
      x: source.left - bounds.left,
      y: source.top - bounds.top,
      width: source.width,
      height: source.height,
      borderRadius: getComputedStyle(card).borderRadius,
    });

    flushSync(renderNext);
    track.scrollLeft = 0;

    const timeline = gsap.timeline({
      async onComplete() {
        flushSync(() => setWallpaper(next));
        const expanded = section.current?.querySelector(".island-explore-wallpaper img");
        await expanded?.decode().catch(() => {});
        image.remove();
        stagedImage.current = null;
        work.current = null;
        running.current = false;
        if (restoreFocus) copy.current?.querySelector("button")?.focus({ preventScroll: true });
      },
    });
    work.current = timeline;
    timeline.to(image, {
      x: 0, y: 0, width: "100%", height: "100%", borderRadius: 0,
      duration: .78, ease: "power3.inOut",
    }, 0);

    for (const item of track.children) {
      const before = oldCards.get(item.dataset.destination);
      const after = item.getBoundingClientRect();
      timeline.fromTo(item, {
        x: before ? before.left - after.left : after.width + 16,
        opacity: before ? 1 : 0,
      }, { x: 0, opacity: 1, duration: .65, ease: "power3.out", clearProps: "transform,opacity" }, .08);
    }

    for (const [i, element] of Array.from(copy.current.querySelectorAll("h2, p")).entries()) {
      const before = sourceCopy[i];
      const after = element.getBoundingClientRect();
      timeline.fromTo(element, {
        x: before.rect.left - after.left,
        y: before.rect.top - after.top,
        scale: before.size / parseFloat(getComputedStyle(element).fontSize),
        opacity: .5, transformOrigin: "top left",
      }, { x: 0, y: 0, scale: 1, opacity: 1, duration: .67, ease: "power3.inOut", clearProps: "transform,opacity" }, .12);
    }
    timeline.from(word.current, { opacity: 0, duration: .36, clearProps: "opacity" }, .49);
    timeline.from(copy.current.querySelector("button"), { opacity: 0, duration: .24, clearProps: "opacity" }, .55);
  }

  function navigateByKey(event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    select(active + (event.key === "ArrowLeft" ? -1 : 1));
  }

  return (
    <section className="island-explore" id="destinations" aria-labelledby="island-explore-title"
      ref={section} onKeyDown={navigateByKey}>
      <MediaFrame key={backdrop.id} src={backdrop.photo} alt="" lazy={false}
        fallbackKind={backdrop.fallbackKind}
        className={`island-explore-wallpaper island-explore-media island-explore-photo-${backdrop.id}`} />
      <div className="island-explore-word" data-place={place.id} aria-hidden="true" ref={word}>
        <span>{place.id === "nuwara-eliya" ? <>Nuwara<br />Eliya</> : place.name}</span>
      </div>
      <div className="island-explore-copy" ref={copy}>
        <h2 id="island-explore-title">{hasSelected ? place.name : <>Welcome<br />to Sri Lanka</>}</h2>
        <p>{hasSelected ? place.summary : introduction}</p>
        <button type="button" onClick={() => onSelectDestination(place.name)} aria-label={`Explore ${place.name}`}>Explore</button>
      </div>
      <div className="island-explore-destinations">
        <div className="island-explore-track" id="island-explore-track" ref={rail}
          role="region" aria-label="Destination cards" tabIndex={0}>
          {destinations.map((_, offset) => {
            const index = wrap(active + offset);
            if (!offset) return null;
            const destination = destinations[index];
            return (
              <div className="island-explore-card" key={destination.id} data-destination={index}>
                <MediaFrame src={destination.photo} alt="" fallbackKind={destination.fallbackKind}
                  className={`island-explore-media island-explore-photo-${destination.id}`} />
                <button type="button" aria-label={`Show ${destination.name}`} onClick={() => select(index)}>
                  <span className="island-explore-card-copy">
                    <strong>{destination.name}</strong>
                    <span>{destination.summary}</span>
                  </span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="island-explore-controls">
          <button type="button" aria-label="Previous destination" aria-controls="island-explore-track"
            onClick={() => select(active - 1)}><HomeIcon name="chevronLeft" /></button>
          <button type="button" aria-label="Next destination" aria-controls="island-explore-track"
            onClick={() => select(active + 1)}><HomeIcon name="chevronRight" /></button>
        </div>
      </div>
    </section>
  );
}
