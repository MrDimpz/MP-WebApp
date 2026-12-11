import TowApp from '../tow/App';
import { InteractiveStreamGate } from '../components/interactive-games/interactive-stream-gate';

export function TowGamePage() {
  return (
    <InteractiveStreamGate gameTitle="Tug of Words" gameSlug="tow">
      <TowApp />
    </InteractiveStreamGate>
  );
}

export default TowGamePage;
