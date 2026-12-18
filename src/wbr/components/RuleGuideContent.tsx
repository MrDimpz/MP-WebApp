import { BookOpen, X } from 'lucide-react';

export interface RuleExplanationEntry {
  id: string;
  title: string;
  badge: string;
  tiers: string;
  description: string;
  keyPoints: string[];
}

export const SPECIAL_RULE_EXPLANATIONS: readonly RuleExplanationEntry[] = [
  {
    id: 'alternating_vc',
    title: 'Alternating Vowel & Consonant',
    badge: 'V ↔ C',
    tiers: 'Tier 3: 5+ letters · Tier 4: 6+ letters',
    description:
      'Every adjacent letter in your word must switch strictly between a vowel and a consonant—never two vowels or two consonants side by side.',
    keyPoints: [
      'Vowels are strictly A, E, I, O, and U.',
      'Y counts as a consonant.',
      'Your word may start with either a vowel or a consonant.',
    ],
  },
  {
    id: 'first_half_alphabet',
    title: 'Only Letters A–M',
    badge: 'A–M ONLY',
    tiers: 'Tier 3: 4+ letters · Tier 4: 6+ letters',
    description:
      'Every letter in your word must belong exclusively to the first half of the alphabet. Zero letters from N through Z are permitted.',
    keyPoints: [
      'Allowed letters: A, B, C, D, E, F, G, H, I, J, K, L, M.',
      'Banned letters: N through Z.',
    ],
  },
  {
    id: 'second_half_alphabet',
    title: 'Only Letters N–Z',
    badge: 'N–Z ONLY',
    tiers: 'Tier 3: 4+ letters · Tier 4: 5+ letters',
    description:
      'Every letter in your word must belong exclusively to the second half of the alphabet. Zero letters from A through M are permitted.',
    keyPoints: [
      'Allowed letters: N, O, P, Q, R, S, T, U, V, W, X, Y, Z.',
      'O and U are the only vowels available in this range.',
    ],
  },
];

export function RuleGuideCards({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      {SPECIAL_RULE_EXPLANATIONS.map((entry) => (
        <div
          key={entry.id}
          className={`rounded-xl bg-[#140421] border border-[#F6C915]/25 ${
            compact ? 'p-2.5 space-y-1.5' : 'p-3 space-y-1.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-[11.5px] font-extrabold uppercase tracking-wide text-white">
              {entry.title}
            </h4>
            <span className="px-1.5 py-0.5 rounded bg-[#F6C915]/15 border border-[#F6C915]/40 text-[9.5px] font-mono font-extrabold text-[#F6C915] shrink-0">
              {entry.badge}
            </span>
          </div>
          <p className="text-[11px] leading-snug text-purple-100/90">
            {entry.description}
          </p>
          <ul className="space-y-0.5 pl-3.5 list-disc text-[10.5px] leading-snug text-purple-200/80">
            {entry.keyPoints.map((pt) => (
              <li key={pt}>{pt}</li>
            ))}
          </ul>
          <div className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-amber-300/85 pt-0.5">
            {entry.tiers}
          </div>
        </div>
      ))}
    </div>
  );
}

export function RuleGuideModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Short Fuse Rule Guide"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[360px] max-h-[84%] rounded-2xl bg-[#1C052D] border border-[#F6C915]/45 shadow-[0_18px_48px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#F6C915]/25 bg-[#26083B] shrink-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#F6C915]" />
            <h3 className="font-display font-black text-[13px] tracking-wide uppercase text-white">
              Special Rule Guide
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rule Guide"
            className="w-7 h-7 rounded-lg bg-[#140421] hover:bg-[#380E59] border border-white/15 text-purple-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5">
          <p className="text-[11px] text-purple-200/80 leading-snug">
            How the trickiest Short Fuse letter rules are checked during live rounds:
          </p>
          <RuleGuideCards />
        </div>
      </div>
    </div>
  );
}
