import WbrApp from '../wbr/App';
import { InteractiveStreamGate } from '../components/interactive-games/interactive-stream-gate';

export function WbrGamePage() {
  return (
    <InteractiveStreamGate
      gameTitle="Short Fuse"
      gameSlug="wbr"
      compactMobileHeader
    >
      <WbrApp />
    </InteractiveStreamGate>
  );
}

export default WbrGamePage;
