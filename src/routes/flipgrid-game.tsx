import { InteractiveStreamGate } from '@/components/interactive-games/interactive-stream-gate';
import FlipGridInteractiveApp from '@/flipgridint/App';

export default function FlipGridGamePage() {
  return (
    <InteractiveStreamGate
      gameTitle="FlipGrid Live"
      gameSlug="flipgridint"
      hideMobileMenuButton
    >
      <FlipGridInteractiveApp />
    </InteractiveStreamGate>
  );
}
