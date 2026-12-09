import React from 'react';
import { AlertCircle, Clock } from 'lucide-react';

interface RoundReminderPopupProps {
  secondsLeft: number | null;
  roundNumber: number;
  contained?: boolean;
}

export const RoundReminderPopup: React.FC<RoundReminderPopupProps> = ({
  secondsLeft,
  roundNumber,
  contained = false,
}) => {
  if (secondsLeft === null || secondsLeft <= 0) return null;

  return (
    <div
      className={`${
        contained ? 'absolute' : 'fixed'
      } inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0115]/80 backdrop-blur-sm`}
    >
      <div
        className={`w-full ${
          contained ? 'max-w-md p-5 space-y-3' : 'max-w-lg p-6 sm:p-7 space-y-4'
        } rounded-2xl bg-gradient-to-b from-[#2B0944] to-[#12031E] border-2 border-[#F6C915] shadow-[0_24px_70px_rgba(0,0,0,0.75)] text-center text-white`}
      >
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F6C915]/20 border border-[#F6C915]/60 text-[#FFE47A] text-xs font-extrabold uppercase tracking-widest">
          <AlertCircle className="w-3.5 h-3.5 text-[#F6C915]" />
          <span>Round {roundNumber} · Quick Reminder</span>
        </div>

        <h3
          className={`font-feud-display ${
            contained ? 'text-2xl' : 'text-3xl sm:text-4xl'
          } font-bold uppercase tracking-wide text-white leading-tight`}
        >
          Your <span className="text-[#F6C915]">First Guess</span> Is Taken!
        </h3>

        <p
          className={`${
            contained ? 'text-sm' : 'text-base sm:text-lg'
          } font-semibold text-[#F4ECFF] leading-relaxed`}
        >
          Only <span className="text-[#F6C915] font-extrabold">ONE guess</span> is allowed per
          strike — wait for the clock and make your first answer count!
        </p>

        <div className="pt-1 flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F6C915] text-[#1D0830] font-feud-mono text-lg font-extrabold tabular-nums shadow-lg">
            <Clock className="w-4 h-4" />
            <span>Round starts in {secondsLeft}s</span>
          </div>
        </div>
      </div>
    </div>
  );
};
