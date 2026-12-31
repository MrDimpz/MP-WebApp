import QuizCityApp from '../quizcity/App';
import { InteractiveStreamGate } from '../components/interactive-games/interactive-stream-gate';

export function QuizCityGamePage() {
  return (
    <InteractiveStreamGate gameTitle="Quiz City" gameSlug="quizcity">
      <QuizCityApp />
    </InteractiveStreamGate>
  );
}

export default QuizCityGamePage;
