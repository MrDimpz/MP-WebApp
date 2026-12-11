import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import PointlessInteractiveApp from '@/pointlessint/App';

export default function PointlessGamePage() {
  return (
    <InteractiveStreamGate
      gameTitle="Pointless Live"
      gameSlug="pointlessint"
      hideMobileMenuButton
    >
      <PointlessInteractiveApp />
    </InteractiveStreamGate>
  );
}
