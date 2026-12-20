import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import GrandWheelInteractiveApp from '@/grandwheelint/App';

export default function GrandWheelGamePage() {
  return (
    <InteractiveStreamGate
      gameTitle="Grand Wheel Live"
      gameSlug="grandwheelint"
      hideMobileMenuButton
    >
      <GrandWheelInteractiveApp />
    </InteractiveStreamGate>
  );
}
