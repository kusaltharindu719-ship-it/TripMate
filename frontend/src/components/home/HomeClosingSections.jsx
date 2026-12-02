import BeyondDestination from "./BeyondDestination";
import ServiceChapters from "./ServiceChapters";
import JourneyMap from "./JourneyMap";
import CinematicFooter from "./CinematicFooter";
import useEditorialMotion from "./useEditorialMotion";
import "../../styles/home-editorial.css";

export default function HomeClosingSections({ onSelectDestination, reducedMotion }) {
  const ref = useEditorialMotion(reducedMotion);

  return (
    <div className="home-editorial" ref={ref}>
      <BeyondDestination onSelectDestination={onSelectDestination} />
      <ServiceChapters />
      <JourneyMap />
      <CinematicFooter />
    </div>
  );
}
