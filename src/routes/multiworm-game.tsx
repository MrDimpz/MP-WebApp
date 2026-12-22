import MultiWormApp from '../multiworm/App';
import { InteractiveStreamGate } from '../components/interactive-games/interactive-stream-gate';

export function MultiWormGamePage() {
  return (
    <InteractiveStreamGate gameTitle="MultiWorm" gameSlug="multiworm">
      <MultiWormApp />
    </InteractiveStreamGate>
  );
}

export default MultiWormGamePage;
