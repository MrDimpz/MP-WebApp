import MpwhApp from '../mpwh/App';
import { InteractiveStreamGate } from '../components/interactive-games/interactive-stream-gate';

export function MpwhGamePage() {
  return (
    <InteractiveStreamGate gameTitle="Word Hunt Extreme" gameSlug="mpwh">
      <MpwhApp />
    </InteractiveStreamGate>
  );
}

export default MpwhGamePage;
