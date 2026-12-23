import { generateProfilePicture } from '../data/avatarGenerator';
import { CosmeticItem, HatCosmeticId, PlayerLoadout, TrailCosmeticId } from '../types/game';

interface CosmeticIconProps {
  item: CosmeticItem;
}

export function CosmeticIcon({ item }: CosmeticIconProps) {
  const accent = item.accentColor;

  if (item.category === 'tombstone') {
    return <TombstoneCosmeticIcon id={item.id} />;
  }

  if (item.category === 'hat') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        <circle cx="24" cy="30" r="12" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
        {item.id === 'none' && (
          <line x1="16" y1="38" x2="32" y2="22" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
        )}
        {item.id === 'neon_crown' && (
          <path
            d="M14 20 L12 10 L19 15 L24 7 L29 15 L36 10 L34 20 Z"
            fill="#FFD166"
            stroke="#92400E"
            strokeWidth="1.4"
          />
        )}
        {item.id === 'cyber_horns' && (
          <g fill="#FF2A6D" stroke="#FFFFFF" strokeWidth="1">
            <path d="M15 21 Q9 14 14 7 Q16 14 20 19 Z" />
            <path d="M33 21 Q39 14 34 7 Q32 14 28 19 Z" />
          </g>
        )}
        {item.id === 'wizard_hat' && (
          <g>
            <ellipse cx="24" cy="20" rx="14" ry="3.5" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="1.2" />
            <path d="M16 20 L25 5 L32 20 Z" fill="#7C3AED" stroke="#DDD6FE" strokeWidth="1.2" />
            <circle cx="24" cy="14" r="2" fill="#FFD166" />
          </g>
        )}
        {item.id === 'arcade_cap' && (
          <g>
            <path d="M13 22 A11 11 0 0 1 35 22 Z" fill="#00F5D4" stroke="#0B0E17" strokeWidth="1.3" />
            <rect x="29" y="19" width="11" height="3.5" rx="1.5" fill="#FF2A6D" />
          </g>
        )}
        {item.id === 'plasma_halo' && (
          <ellipse cx="24" cy="12" rx="12" ry="3.5" fill="none" stroke="#00F5D4" strokeWidth="2.8" />
        )}
        {item.id === 'streamer_headset' && (
          <g>
            <path d="M11 30 A13 13 0 0 1 37 30" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
            <rect x="8" y="25" width="4.5" height="10" rx="2" fill="#FF2A6D" stroke="#00F5D4" strokeWidth="1" />
            <rect x="35.5" y="25" width="4.5" height="10" rx="2" fill="#FF2A6D" stroke="#00F5D4" strokeWidth="1" />
          </g>
        )}
        {item.id === 'pixel_visor' && (
          <g>
            <rect x="13" y="26" width="22" height="6" rx="1" fill="#05070D" />
            <rect x="15" y="27.5" width="7" height="3" fill="#00F5D4" />
            <rect x="26" y="27.5" width="7" height="3" fill="#00F5D4" />
          </g>
        )}
        {item.id === 'party_hat' && (
          <g>
            <path d="M16 20 L24 5 L32 20 Z" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="24" cy="5" r="2.6" fill="#FFD166" />
            <circle cx="22" cy="14" r="1.4" fill="#00F5D4" />
            <circle cx="27" cy="17" r="1.4" fill="#FFD166" />
          </g>
        )}
        {item.id === 'cat_ears' && (
          <g>
            <path d="M13 21 L12 10 L21 17 Z" fill="#1E1B4B" stroke="#FB7185" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M35 21 L36 10 L27 17 Z" fill="#1E1B4B" stroke="#FB7185" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M14.5 18.5 L14.2 13 L18.5 16.8 Z" fill="#FB7185" />
            <path d="M33.5 18.5 L33.8 13 L29.5 16.8 Z" fill="#FB7185" />
          </g>
        )}
        {item.id === 'beanie' && (
          <g>
            <circle cx="24" cy="9" r="3" fill="#A7F3D0" stroke="#065F46" strokeWidth="1.1" />
            <path d="M13 21 A11 10 0 0 1 35 21 Z" fill="#10B981" stroke="#064E3B" strokeWidth="1.2" />
            <rect x="11.5" y="18.5" width="25" height="4.5" rx="2.2" fill="#34D399" stroke="#064E3B" strokeWidth="1.2" />
          </g>
        )}
        {item.id === 'chef_toque' && (
          <g>
            <path
              d="M15 20 C11 17 12 11 17 11 C18 7 24 6 27 9 C32 8 36 12 34 17 C35 19 34 20 33 20 Z"
              fill="#F8FAFC"
              stroke="#64748B"
              strokeWidth="1.2"
            />
            <rect x="16" y="18.5" width="16" height="4" rx="1" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.1" />
          </g>
        )}
        {item.id === 'pirate_hat' && (
          <g>
            <path
              d="M9 21 Q16 11 24 10 Q32 11 39 21 Q31 18 24 19 Q17 18 9 21 Z"
              fill="#1E1B2E"
              stroke="#F59E0B"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="14.5" r="2.2" fill="#F8FAFC" />
          </g>
        )}
        {item.id === 'top_hat' && (
          <g>
            <rect x="16" y="7" width="16" height="13" rx="1.5" fill="#1E1B2E" stroke="#C084FC" strokeWidth="1.2" />
            <rect x="16" y="16" width="16" height="3" fill="#F6C915" />
            <rect x="11" y="19" width="26" height="3" rx="1.5" fill="#1E1B2E" stroke="#C084FC" strokeWidth="1.1" />
          </g>
        )}
        {item.id === 'viking_helm' && (
          <g>
            <path d="M13 21 A11 10 0 0 1 35 21 Z" fill="#94A3B8" stroke="#334155" strokeWidth="1.3" />
            <rect x="12" y="18.5" width="24" height="3" rx="1" fill="#F6C915" />
            <path d="M13 18 Q5 15 8 7 Q10 13 15 15 Z" fill="#FEF3C7" stroke="#78350F" strokeWidth="1.1" />
            <path d="M35 18 Q43 15 40 7 Q38 13 33 15 Z" fill="#FEF3C7" stroke="#78350F" strokeWidth="1.1" />
          </g>
        )}
        {item.id === 'cowboy_hat' && (
          <g>
            <path d="M9 20 Q24 23 39 20 Q36 17 31 18 L29 10 Q24 13 19 10 L17 18 Q12 17 9 20 Z" fill="#B45309" stroke="#FDE68A" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="17" y="16" width="14" height="2.4" fill="#F6C915" />
          </g>
        )}
        {item.id === 'astro_helmet' && (
          <g>
            <circle cx="24" cy="29" r="14.5" fill="rgba(56, 189, 248, 0.22)" stroke="#38BDF8" strokeWidth="2" />
            <path d="M15 21 A11 11 0 0 1 28 17" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          </g>
        )}
        {item.id === 'samurai_kabuto' && (
          <g>
            <path d="M12 22 A12 10 0 0 1 36 22 L38 25 L10 25 Z" fill="#991B1B" stroke="#F6C915" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M24 15 L14 6 L20 15 L24 11 L28 15 L34 6 L24 15 Z" fill="#F6C915" stroke="#78350F" strokeWidth="0.9" strokeLinejoin="round" />
          </g>
        )}
        {item.id === 'propeller_cap' && (
          <g>
            <path d="M13 21 A11 10 0 0 1 24 11 L24 21 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="1.1" />
            <path d="M24 11 A11 10 0 0 1 35 21 L24 21 Z" fill="#3B82F6" stroke="#1E293B" strokeWidth="1.1" />
            <path d="M19 21 A5.5 9.5 0 0 1 29 21 Z" fill="#FACC15" stroke="#1E293B" strokeWidth="1.1" />
            <line x1="24" y1="11" x2="24" y2="7" stroke="#94A3B8" strokeWidth="1.8" />
            <g transform="translate(24 7)">
              <g>
                <animateTransform
                  attributeName="transform"
                  type="scale"
                  values="1 1;0.18 1;1 1"
                  dur="0.45s"
                  repeatCount="indefinite"
                />
                <ellipse cx="-5.5" cy="0" rx="5.5" ry="1.8" fill="#22C55E" stroke="#064E3B" strokeWidth="0.9" />
                <ellipse cx="5.5" cy="0" rx="5.5" ry="1.8" fill="#FACC15" stroke="#78350F" strokeWidth="0.9" />
              </g>
            </g>
            <circle cx="24" cy="7" r="1.7" fill="#EF4444" />
          </g>
        )}
        {item.id === 'frog_hat' && (
          <g>
            <path d="M12 22 A12 10 0 0 1 36 22 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.3" />
            <circle cx="17" cy="12" r="4.2" fill="#22C55E" stroke="#14532D" strokeWidth="1.2" />
            <circle cx="31" cy="12" r="4.2" fill="#22C55E" stroke="#14532D" strokeWidth="1.2" />
            <circle cx="17" cy="12" r="2.6" fill="#FFFFFF" />
            <circle cx="31" cy="12" r="2.6" fill="#FFFFFF" />
            <circle cx="17.6" cy="12" r="1.3" fill="#0F172A" />
            <circle cx="30.4" cy="12" r="1.3" fill="#0F172A" />
            <circle cx="15" cy="19.5" r="1.5" fill="#FB7185" opacity="0.85" />
            <circle cx="33" cy="19.5" r="1.5" fill="#FB7185" opacity="0.85" />
          </g>
        )}
        {item.id === 'santa_hat' && (
          <g>
            <path d="M13 20 C14 9 25 6 35 12 C37 14 38 17 37 18 C32 14 29 16 34 20 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="11" y="18.5" width="25" height="4.2" rx="2.1" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
            <circle cx="38" cy="16.5" r="3" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
          </g>
        )}
        {item.id === 'bucket_hat' && (
          <g>
            <path d="M15 19 L17.5 11.5 Q24 10 30.5 11.5 L33 19 Z" fill="#F59E0B" stroke="#78350F" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="15.5" y="16" width="17" height="2.6" fill="#0EA5E9" />
            <path d="M9.5 22 Q24 18 38.5 22 L34 18.5 Q24 17 14 18.5 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="1.2" strokeLinejoin="round" />
          </g>
        )}
        {item.id === 'grad_cap' && (
          <g>
            <rect x="16" y="16" width="16" height="5" rx="1" fill="#1E1B4B" stroke="#6366F1" strokeWidth="1.1" />
            <polygon points="24,8 39,14.5 24,20 9,14.5" fill="#312E81" stroke="#A5B4FC" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M24 14.5 L36 16.5 L36 24" fill="none" stroke="#FACC15" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="36" cy="24.5" r="2" fill="#FACC15" />
          </g>
        )}
        {item.id === 'jester_hat' && (
          <g>
            <path d="M16 20 Q8 14 9 8 Q15 11 21 15 Z" fill="#9333EA" stroke="#FDE047" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M32 20 Q40 14 39 8 Q33 11 27 15 Z" fill="#EC4899" stroke="#FDE047" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M18 19 Q24 5 29 9 Q27 14 30 19 Z" fill="#06B6D4" stroke="#FDE047" strokeWidth="1.1" strokeLinejoin="round" />
            <circle cx="9" cy="8" r="2.2" fill="#FACC15" />
            <circle cx="29" cy="8.5" r="2.2" fill="#FACC15" />
            <circle cx="39" cy="8" r="2.2" fill="#FACC15" />
          </g>
        )}
        {item.id === 'sombrero' && (
          <g>
            <path d="M17 18 Q24 5 31 18 Z" fill="#FBBF24" stroke="#9A3412" strokeWidth="1.2" />
            <ellipse cx="24" cy="19.5" rx="16.5" ry="4.2" fill="#F59E0B" stroke="#9A3412" strokeWidth="1.3" />
            <path d="M11 19.5 L15 18 L19 20.5 L24 18 L29 20.5 L33 18 L37 19.5" fill="none" stroke="#EF4444" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {item.id === 'detective_hat' && (
          <g>
            <path d="M14 20 A10 9 0 0 1 34 20 Z" fill="#A16207" stroke="#451A03" strokeWidth="1.2" />
            <path d="M9 21 Q13 18.5 17 20 Q13 22.5 9 21 Z" fill="#78350F" stroke="#451A03" strokeWidth="1" />
            <path d="M39 21 Q35 18.5 31 20 Q35 22.5 39 21 Z" fill="#78350F" stroke="#451A03" strokeWidth="1" />
            <path d="M24 11 L24 20 M19 13 L19 20 M29 13 L29 20" stroke="#FDE68A" strokeWidth="0.8" opacity="0.6" />
            <circle cx="24" cy="11" r="1.6" fill="#451A03" />
          </g>
        )}
        {item.id === 'flower_crown' && (
          <g>
            <path d="M12 20 Q24 15.5 36 20" fill="none" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="15" cy="18.5" r="3.2" fill="#FB7185" />
            <circle cx="15" cy="18.5" r="1.1" fill="#FEF08A" />
            <circle cx="24" cy="16.5" r="3.8" fill="#FACC15" />
            <circle cx="24" cy="16.5" r="1.3" fill="#F97316" />
            <circle cx="33" cy="18.5" r="3.2" fill="#C084FC" />
            <circle cx="33" cy="18.5" r="1.1" fill="#FEF08A" />
            <circle cx="19.5" cy="17.2" r="2.2" fill="#38BDF8" />
            <circle cx="28.5" cy="17.2" r="2.2" fill="#F472B6" />
          </g>
        )}
        {item.id === 'pharaoh_nemes' && (
          <g>
            <path d="M11 26 L14 12 Q24 8 34 12 L37 26 L32 26 L31 18 Q24 16 17 18 L16 26 Z" fill="#F6C915" stroke="#78350F" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M14 15 H34 M13 19 H17 M31 19 H35 M12.5 23 H16.5 M31.5 23 H35.5" stroke="#1D4ED8" strokeWidth="1.8" />
            <path d="M24 14 L22.5 9.5 Q24 7 25.5 9.5 Z" fill="#FACC15" stroke="#92400E" strokeWidth="0.9" />
          </g>
        )}
        {item.id === 'unicorn_horn' && (
          <g>
            {/* Pastel ears */}
            <path d="M13 22 L11 13 L19 18 Z" fill="#FDF2F8" stroke="#F472B6" strokeWidth="1.2" strokeLinejoin="round" />
            <path d="M35 22 L37 13 L29 18 Z" fill="#FDF2F8" stroke="#F472B6" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Pastel mane tufts */}
            <circle cx="19" cy="19" r="3" fill="#A78BFA" />
            <circle cx="29" cy="19" r="3" fill="#67E8F9" />
            <circle cx="24" cy="19.5" r="3.2" fill="#F472B6" />
            {/* Spiraled golden-pastel unicorn horn */}
            <path d="M20.5 18.5 L24 4 L27.5 18.5 Z" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M21.4 15.5 L26.5 14 M22.2 12 L25.8 10.6 M23 8.5 L25 7.5" stroke="#EC4899" strokeWidth="1.1" strokeLinecap="round" />
            {/* Twinkling sparkles */}
            <path d="M14 9 L15 6.5 L16 9 L18.5 10 L16 11 L15 13.5 L14 11 L11.5 10 Z" fill="#67E8F9">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" repeatCount="indefinite" />
            </path>
            <path d="M32 7 L32.8 5 L33.6 7 L35.6 7.8 L33.6 8.6 L32.8 10.6 L32 8.6 L30 7.8 Z" fill="#FDE047">
              <animate attributeName="opacity" values="1;0.2;1" dur="1.2s" repeatCount="indefinite" />
            </path>
          </g>
        )}
        {item.id === 'devil_set' && (
          <g>
            {/* Swishing devil tail */}
            <g>
              <animateTransform
                attributeName="transform"
                type="rotate"
                values="-10 34 36;14 34 36;-10 34 36"
                dur="1.4s"
                repeatCount="indefinite"
              />
              <path
                d="M34 36 Q42 36 42 29 Q42 24 38 25"
                fill="none"
                stroke="#EF4444"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <polygon points="35,23 41,22 39,28" fill="#DC2626" stroke="#FCA5A5" strokeWidth="0.7" />
            </g>
            {/* Curved crimson devil horns */}
            <path d="M15 21 Q8 13 13 6 Q16 12 20 18 Z" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M33 21 Q40 13 35 6 Q32 12 28 18 Z" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.1" strokeLinejoin="round" />
          </g>
        )}
        {item.id === 'flaming_crown' && (
          <g>
            <g>
              <animateTransform attributeName="transform" type="scale" values="1 0.9;1 1.12;1 0.9" additive="sum" dur="0.75s" repeatCount="indefinite" />
              <path d="M14 18 Q13 9 18 12 Q20 4 24 9 Q28 4 30 12 Q35 9 34 18 Z" fill="#F97316" opacity="0.92" />
              <path d="M17 18 Q18 11 21 13 Q24 6 27 13 Q30 11 31 18 Z" fill="#FDE047" />
            </g>
            <path d="M14 21 L13 13 L19 16.5 L24 11 L29 16.5 L35 13 L34 21 Z" fill="#FACC15" stroke="#9A3412" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="24" cy="17.5" r="1.8" fill="#EF4444" />
          </g>
        )}
        {item.id === 'angel_wings' && (
          <g>
            {/* Bobbing halo */}
            <ellipse cx="24" cy="11.5" rx="9.5" ry="2.8" fill="none" stroke="#FDE047" strokeWidth="2.2">
              <animate attributeName="cy" values="12;10;12" dur="1.8s" repeatCount="indefinite" />
            </ellipse>
            {/* Left flapping wing */}
            <g>
              <animateTransform attributeName="transform" type="rotate" values="-14 14 29;10 14 29;-14 14 29" dur="1.3s" repeatCount="indefinite" />
              <path d="M13 28 Q3 20 5 15 Q9 19 12 22 Q4 24 6 29 Q9 28 13 31 Z" fill="#F8FAFC" stroke="#BAE6FD" strokeWidth="1" strokeLinejoin="round" />
            </g>
            {/* Right flapping wing */}
            <g>
              <animateTransform attributeName="transform" type="rotate" values="14 34 29;-10 34 29;14 34 29" dur="1.3s" repeatCount="indefinite" />
              <path d="M35 28 Q45 20 43 15 Q39 19 36 22 Q44 24 42 29 Q39 28 35 31 Z" fill="#F8FAFC" stroke="#BAE6FD" strokeWidth="1" strokeLinejoin="round" />
            </g>
          </g>
        )}
        {item.id === 'ufo_beam' && (
          <g>
            {/* Tractor beam */}
            <polygon points="18,14 30,14 35,34 13,34" fill="#34D399" opacity="0.26">
              <animate attributeName="opacity" values="0.14;0.38;0.14" dur="1.2s" repeatCount="indefinite" />
            </polygon>
            <g>
              <animateTransform attributeName="transform" type="translate" values="0 0;0 -2;0 0" dur="1.6s" repeatCount="indefinite" />
              <path d="M18 12 A6 5 0 0 1 30 12 Z" fill="#67E8F9" stroke="#0E7490" strokeWidth="1" />
              <ellipse cx="24" cy="13" rx="12" ry="3.4" fill="#94A3B8" stroke="#334155" strokeWidth="1.1" />
              <circle cx="17" cy="13" r="1.2" fill="#34D399" />
              <circle cx="24" cy="14" r="1.2" fill="#FDE047" />
              <circle cx="31" cy="13" r="1.2" fill="#F472B6" />
            </g>
          </g>
        )}
        {item.id === 'orbiting_stars' && (
          <g>
            <ellipse cx="24" cy="15" rx="15" ry="4.5" fill="none" stroke="#FDE047" strokeWidth="1" strokeDasharray="3 3" opacity="0.65" />
            <circle cx="10" cy="15" r="2.6" fill="#FDE047">
              <animate attributeName="cx" values="9;24;39;24;9" dur="2.2s" repeatCount="indefinite" />
              <animate attributeName="cy" values="15;19.5;15;10.5;15" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="38" cy="15" r="2.2" fill="#38BDF8">
              <animate attributeName="cx" values="39;24;9;24;39" dur="2.2s" repeatCount="indefinite" />
              <animate attributeName="cy" values="15;10.5;15;19.5;15" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="24" cy="10.5" r="2" fill="#F472B6">
              <animate attributeName="cx" values="24;39;24;9;24" dur="2.2s" repeatCount="indefinite" />
              <animate attributeName="cy" values="10.5;15;19.5;15;10.5" dur="2.2s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
        {item.id === 'thunder_cloud' && (
          <g>
            <path d="M25 17 L21 24 H25 L22 30 L29 22 H25 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="0.6">
              <animate attributeName="opacity" values="0.15;1;0.2;1;0.15" dur="1.5s" repeatCount="indefinite" />
            </path>
            <g>
              <animateTransform attributeName="transform" type="translate" values="0 0;0 -1.5;0 0" dur="1.8s" repeatCount="indefinite" />
              <path
                d="M14 17 A4.5 4.5 0 0 1 17 9 A6 6 0 0 1 28 8 A5 5 0 0 1 35 13 A4 4 0 0 1 33 17 Z"
                fill="#475569"
                stroke="#94A3B8"
                strokeWidth="1.1"
              />
            </g>
          </g>
        )}
        {item.id === 'halo_horns' && (
          <g>
            {/* Curved crimson devil horns */}
            <path d="M15 22 Q7 13 13 6 Q16 12 20 19 Z" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.1" strokeLinejoin="round" />
            <path d="M33 22 Q41 13 35 6 Q32 12 28 19 Z" fill="#DC2626" stroke="#FCA5A5" strokeWidth="1.1" strokeLinejoin="round" />
            {/* Bobbing glowing golden halo */}
            <g>
              <animateTransform attributeName="transform" type="translate" values="0 0;0 -2;0 0" dur="1.6s" repeatCount="indefinite" />
              <ellipse cx="24" cy="9.5" rx="9" ry="2.7" fill="none" stroke="#FACC15" strokeWidth="3.6" opacity="0.35" />
              <ellipse cx="24" cy="9.5" rx="9" ry="2.7" fill="none" stroke="#FEF08A" strokeWidth="2.1" />
              <circle cx="15" cy="9.5" r="1.2" fill="#FFFFFF">
                <animate attributeName="opacity" values="0.2;1;0.2" dur="1.1s" repeatCount="indefinite" />
              </circle>
              <circle cx="33" cy="9.5" r="1.1" fill="#FDE047">
                <animate attributeName="opacity" values="1;0.2;1" dur="1.1s" repeatCount="indefinite" />
              </circle>
            </g>
          </g>
        )}
        {item.id === 'fairy_wings' && (
          <g>
            {/* Left fluttering iridescent fairy wing */}
            <g>
              <animateTransform attributeName="transform" type="rotate" values="-16 14 29;12 14 29;-16 14 29" dur="1.15s" repeatCount="indefinite" />
              <path d="M13 28 Q2 18 4 12 Q9 13 13 21 Q3 24 5 31 Q9 32 13 29 Z" fill="#F0ABFC" fillOpacity="0.82" stroke="#E879F9" strokeWidth="1" strokeLinejoin="round" />
              <path d="M13 29 Q4 31 6 37 Q10 37 13 32 Z" fill="#67E8F9" fillOpacity="0.78" stroke="#A78BFA" strokeWidth="0.9" strokeLinejoin="round" />
            </g>
            {/* Right fluttering iridescent fairy wing */}
            <g>
              <animateTransform attributeName="transform" type="rotate" values="16 34 29;-12 34 29;16 34 29" dur="1.15s" repeatCount="indefinite" />
              <path d="M35 28 Q46 18 44 12 Q39 13 35 21 Q45 24 43 31 Q39 32 35 29 Z" fill="#F0ABFC" fillOpacity="0.82" stroke="#E879F9" strokeWidth="1" strokeLinejoin="round" />
              <path d="M35 29 Q44 31 42 37 Q38 37 35 32 Z" fill="#67E8F9" fillOpacity="0.78" stroke="#A78BFA" strokeWidth="0.9" strokeLinejoin="round" />
            </g>
            {/* Pixie dust sparkles */}
            <circle cx="8" cy="14" r="1.4" fill="#FEF08A">
              <animate attributeName="opacity" values="0.15;1;0.15" dur="0.95s" repeatCount="indefinite" />
            </circle>
            <circle cx="40" cy="15" r="1.4" fill="#67E8F9">
              <animate attributeName="opacity" values="1;0.15;1" dur="0.95s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
        {item.id === 'bikini' && (
          <g>
            {/* Halter straps */}
            <path d="M19.5 29 L21.5 23 M28.5 29 L26.5 23" stroke="#FB7185" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M14.5 34.2 L33.5 34.2" stroke="#FB7185" strokeWidth="1.3" strokeLinecap="round" />
            {/* Left & right bikini cups */}
            <path d="M16.5 34.2 L19.8 28.4 L23.4 34.2 Z" fill="#F43F5E" stroke="#FDE68A" strokeWidth="0.9" strokeLinejoin="round" />
            <path d="M24.6 34.2 L28.2 28.4 L31.5 34.2 Z" fill="#F43F5E" stroke="#FDE68A" strokeWidth="0.9" strokeLinejoin="round" />
            <circle cx="24" cy="34.1" r="1.2" fill="#FDE047" />
            {/* Matching bikini bottom */}
            <path d="M17.5 37.2 Q24 38.6 30.5 37.2 L25.6 41.6 Q24 42.2 22.4 41.6 Z" fill="#F43F5E" stroke="#FDE68A" strokeWidth="0.9" strokeLinejoin="round" />
          </g>
        )}
        {item.id === 'cyber_cat_ears' && (
          <g>
            {/* Floating holo headband */}
            <path d="M13 21 Q24 14 35 21" fill="none" stroke="#22D3EE" strokeWidth="2.2" strokeLinecap="round" />
            {/* Left holographic ear */}
            <path d="M13 20 L11 8 L21 15 Z" fill="#0891B2" fillOpacity="0.45" stroke="#22D3EE" strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="13.5" y="13" width="1.6" height="4" rx="0.5" fill="#F472B6">
              <animate attributeName="height" values="2;5.5;2" dur="0.7s" repeatCount="indefinite" />
              <animate attributeName="y" values="15;11.5;15" dur="0.7s" repeatCount="indefinite" />
            </rect>
            <rect x="16" y="14" width="1.6" height="3" rx="0.5" fill="#67E8F9">
              <animate attributeName="height" values="4.5;2;4.5" dur="0.65s" repeatCount="indefinite" />
              <animate attributeName="y" values="12.5;15;12.5" dur="0.65s" repeatCount="indefinite" />
            </rect>
            {/* Right holographic ear */}
            <path d="M35 20 L37 8 L27 15 Z" fill="#0891B2" fillOpacity="0.45" stroke="#22D3EE" strokeWidth="1.4" strokeLinejoin="round" />
            <rect x="30.5" y="14" width="1.6" height="3" rx="0.5" fill="#67E8F9">
              <animate attributeName="height" values="2;4.5;2" dur="0.65s" repeatCount="indefinite" />
              <animate attributeName="y" values="15;12.5;15" dur="0.65s" repeatCount="indefinite" />
            </rect>
            <rect x="33" y="13" width="1.6" height="4" rx="0.5" fill="#F472B6">
              <animate attributeName="height" values="5.5;2;5.5" dur="0.7s" repeatCount="indefinite" />
              <animate attributeName="y" values="11.5;15;11.5" dur="0.7s" repeatCount="indefinite" />
            </rect>
          </g>
        )}
        {item.id === 'dragon_horns' && (
          <g>
            {/* Sweeping obsidian-gold dragon horns */}
            <path d="M16 23 Q6 17 7 6 Q11 11 13 13 Q15 9 19 18 Z" fill="#1E1B4B" stroke="#F97316" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M32 23 Q42 17 41 6 Q37 11 35 13 Q33 9 29 18 Z" fill="#1E1B4B" stroke="#F97316" strokeWidth="1.4" strokeLinejoin="round" />
            <path d="M10 14 L15 16 M38 14 L33 16" stroke="#FDE047" strokeWidth="1.2" strokeLinecap="round" />
            {/* Rising animated embers */}
            <circle cx="11" cy="8" r="1.4" fill="#FDE047">
              <animate attributeName="cy" values="12;4;12" dur="1.2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.2;1;0.2" dur="1.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="37" cy="9" r="1.4" fill="#FB923C">
              <animate attributeName="cy" values="13;5;13" dur="1.05s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0.2;1" dur="1.05s" repeatCount="indefinite" />
            </circle>
            <circle cx="24" cy="11" r="1.2" fill="#EF4444">
              <animate attributeName="cy" values="15;6;15" dur="1.35s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.2;1;0.2" dur="1.35s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
        {item.id === 'cosmic_ring' && (
          <g>
            {/* Tilted glowing Saturn nebula ring */}
            <g transform="rotate(-18 24 27)">
              <ellipse cx="24" cy="27" rx="19" ry="5.6" fill="none" stroke="#A855F7" strokeWidth="3.4" opacity="0.45" />
              <ellipse cx="24" cy="27" rx="19" ry="5.6" fill="none" stroke="#E879F9" strokeWidth="1.6" />
              <ellipse cx="24" cy="27" rx="15" ry="4.1" fill="none" stroke="#38BDF8" strokeWidth="1.1" strokeDasharray="3 2" />
            </g>
            {/* Orbiting mini moons */}
            <circle cx="9" cy="31" r="2.2" fill="#FEF08A">
              <animate attributeName="cx" values="7;41;7" dur="2.2s" repeatCount="indefinite" />
              <animate attributeName="cy" values="32;22;32" dur="2.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="39" cy="22" r="1.7" fill="#67E8F9">
              <animate attributeName="cx" values="41;7;41" dur="2.2s" repeatCount="indefinite" />
              <animate attributeName="cy" values="22;32;22" dur="2.2s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
        {item.id === 'phoenix_crest' && (
          <g>
            {/* Living fiery phoenix plume */}
            <g>
              <animateTransform attributeName="transform" type="scale" values="1 1;1.05 1.1;1 1" dur="0.9s" repeatCount="indefinite" additive="sum" />
              <path d="M16 22 Q9 11 14 5 Q18 11 20 18 Z" fill="#DC2626" stroke="#FDBA74" strokeWidth="1" />
              <path d="M32 22 Q39 11 34 5 Q30 11 28 18 Z" fill="#DC2626" stroke="#FDBA74" strokeWidth="1" />
              <path d="M19 20 Q24 2 29 20 Z" fill="#F97316" stroke="#FEF08A" strokeWidth="1.1" />
              <path d="M21.5 19 Q24 8 26.5 19 Z" fill="#FEF08A" />
            </g>
            <path d="M14 21 Q24 18 34 21" fill="none" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="24" cy="5" r="1.4" fill="#FEF08A">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="0.75s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
      </svg>
    );
  }

  if (item.category === 'trail') {
    return (
      <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
        {item.id === 'none' ? (
          <circle cx="24" cy="24" r="9" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" strokeDasharray="3 3" />
        ) : item.id === 'glitch_pixels' ? (
          <g>
            <rect x="7" y="26" width="5" height="5" fill="#38BDF8" opacity="0.35" />
            <rect x="14" y="21" width="6" height="6" fill="#00F5D4" opacity="0.6" />
            <rect x="22" y="18" width="7" height="7" fill="#38BDF8" opacity="0.85" />
            <circle cx="34" cy="19" r="7" fill="#00F5D4" />
          </g>
        ) : item.id === 'prism_ribbon' ? (
          <g>
            <circle cx="10" cy="30" r="4" fill="#A78BFA" opacity="0.55" />
            <circle cx="17" cy="26" r="5" fill="#F472B6" opacity="0.7" />
            <circle cx="25" cy="22" r="6" fill="#FFD166" opacity="0.85" />
            <circle cx="34" cy="18" r="7.5" fill="#00F5D4" />
          </g>
        ) : item.id === 'bubble_pop' ? (
          <g>
            <circle cx="11" cy="32" r="3.5" fill="rgba(103,232,249,0.22)" stroke="#67E8F9" strokeWidth="1.4" />
            <circle cx="19" cy="26" r="5" fill="rgba(103,232,249,0.25)" stroke="#67E8F9" strokeWidth="1.5" />
            <circle cx="31" cy="19" r="7.5" fill="rgba(103,232,249,0.28)" stroke="#67E8F9" strokeWidth="1.8" />
            <circle cx="28.5" cy="16.5" r="1.8" fill="#FFFFFF" opacity="0.85" />
          </g>
        ) : item.id === 'cherry_petals' ? (
          <g fill="#F9A8D4">
            <ellipse cx="11" cy="31" rx="4" ry="2.2" transform="rotate(-35 11 31)" opacity="0.55" />
            <ellipse cx="20" cy="26" rx="5" ry="2.8" transform="rotate(20 20 26)" opacity="0.8" />
            <ellipse cx="32" cy="18" rx="6.5" ry="3.6" transform="rotate(-25 32 18)" fill="#F472B6" />
          </g>
        ) : item.id === 'frost_crystals' ? (
          <g>
            <polygon points="12,27 16,31 12,35 8,31" fill="#7DD3FC" opacity="0.45" />
            <polygon points="21,21 26,26 21,31 16,26" fill="#BAE6FD" opacity="0.75" />
            <polygon points="33,12 40,19 33,26 26,19" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.4" />
          </g>
        ) : item.id === 'fart_cloud' ? (
          <g>
            {/* Small trailing green puff */}
            <circle cx="9.5" cy="34" r="3" fill="#65A30D" opacity="0.55" />
            <circle cx="12.5" cy="33" r="2.6" fill="#84CC16" opacity="0.65" />
            {/* Mid green cloud puff */}
            <circle cx="18" cy="28" r="4.2" fill="#65A30D" opacity="0.78" />
            <circle cx="22" cy="26.5" r="4.4" fill="#84CC16" opacity="0.82" />
            <circle cx="20" cy="24.5" r="3.6" fill="#A3E635" opacity="0.85" />
            {/* Main billowing green puff */}
            <circle cx="29" cy="21" r="6" fill="#4D7C0F" stroke="#1A2E05" strokeWidth="1" />
            <circle cx="35.5" cy="21.5" r="5" fill="#65A30D" />
            <circle cx="32.5" cy="17" r="5.4" fill="#84CC16" />
            <circle cx="31" cy="16.5" r="2.6" fill="#BEF264" opacity="0.85" />
            {/* Little stink wisps */}
            <path d="M28 11 Q26.5 8.5 28.5 6.5" fill="none" stroke="#A3E635" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M34.5 10 Q36 7.5 34 5.5" fill="none" stroke="#84CC16" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        ) : item.id === 'toxic_slime' ? (
          <g>
            <circle cx="10" cy="32" r="3.5" fill="#84CC16" opacity="0.45" />
            <circle cx="19" cy="26" r="5" fill="#A3E635" opacity="0.75" />
            <circle cx="32" cy="19" r="7" fill="#84CC16" stroke="#ECFCCB" strokeWidth="1.3" />
            <circle cx="24" cy="31" r="2.2" fill="#BEF264" />
          </g>
        ) : item.id === 'electric_arcs' ? (
          <g>
            <path d="M8 33 L16 25 L21 28 L29 19 L34 22 L40 13" fill="none" stroke="#60A5FA" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M8 33 L16 25 L21 28 L29 19 L34 22 L40 13" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : item.id === 'galaxy_nebula' ? (
          <g>
            <circle cx="12" cy="30" r="5" fill="#7C3AED" opacity="0.45" />
            <circle cx="22" cy="24" r="6.5" fill="#A855F7" opacity="0.65" />
            <circle cx="33" cy="18" r="8" fill="#C084FC" opacity="0.85" />
            <circle cx="33" cy="18" r="2" fill="#FFFFFF" />
            <circle cx="20" cy="22" r="1.4" fill="#FFD166" />
          </g>
        ) : item.id === 'double_helix' ? (
          <g fill="none" strokeLinecap="round">
            <path d="M6 34 C12 20, 18 40, 24 24 C30 8, 36 28, 42 14" stroke="#38BDF8" strokeWidth="2.8" />
            <path d="M6 26 C12 40, 18 20, 24 24 C30 28, 36 8, 42 22" stroke="#EC4899" strokeWidth="2.8" />
            <line x1="12" y1="27" x2="12" y2="33" stroke="#E0F2FE" strokeWidth="1.4" opacity="0.85" />
            <line x1="24" y1="21" x2="24" y2="27" stroke="#E0F2FE" strokeWidth="1.4" opacity="0.85" />
            <line x1="36" y1="15" x2="36" y2="21" stroke="#E0F2FE" strokeWidth="1.4" opacity="0.85" />
            <circle cx="40" cy="16" r="3" fill="#38BDF8">
              <animate attributeName="r" values="2.4;3.5;2.4" dur="1.2s" repeatCount="indefinite" />
            </circle>
          </g>
        ) : item.id === 'unicorn_rainbow' ? (
          <g fill="none" strokeLinecap="round">
            <path d="M6 34 Q14 20 24 25 T42 14" stroke="#F472B6" strokeWidth="3" />
            <path d="M6 30 Q14 16 24 21 T42 10" stroke="#FDE047" strokeWidth="2.6" />
            <path d="M6 26 Q14 12 24 17 T42 6" stroke="#67E8F9" strokeWidth="2.4" />
            <circle cx="15" cy="19" r="1.8" fill="#FFFFFF">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="1.1s" repeatCount="indefinite" />
            </circle>
            <circle cx="32" cy="17" r="2.1" fill="#FEF08A">
              <animate attributeName="opacity" values="1;0.2;1" dur="1.3s" repeatCount="indefinite" />
            </circle>
          </g>
        ) : item.id === 'devil_flames' ? (
          <g>
            <path d="M8 36 Q18 38 16 26 Q14 16 26 20 Q36 24 34 10" fill="none" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" />
            <path d="M10 34 Q18 35 17 26 Q16 18 26 20 Q34 22 34 12" fill="none" stroke="#F97316" strokeWidth="2" strokeLinecap="round" />
            <circle cx="34" cy="12" r="4" fill="#FDE047">
              <animate attributeName="r" values="3;4.5;3" dur="0.8s" repeatCount="indefinite" />
            </circle>
            <circle cx="18" cy="24" r="2.2" fill="#FCA5A5" />
          </g>
        ) : item.id === 'butterfly_swarm' ? (
          <g>
            <path d="M7 36 Q18 22 25 28 T40 12" fill="none" stroke="#F9A8D4" strokeWidth="1.2" strokeDasharray="2 3" opacity="0.7" />
            <g transform="translate(15 27) rotate(-25)">
              <ellipse cx="-3" cy="-1" rx="3.4" ry="2.2" fill="#C084FC" />
              <ellipse cx="3" cy="-1" rx="3.4" ry="2.2" fill="#C084FC" />
              <ellipse cx="-2" cy="2" rx="2" ry="1.5" fill="#F472B6" />
              <ellipse cx="2" cy="2" rx="2" ry="1.5" fill="#F472B6" />
            </g>
            <g transform="translate(32 16) rotate(-20)">
              <g>
                <animateTransform attributeName="transform" type="scale" values="1 1;0.45 1;1 1" dur="0.55s" repeatCount="indefinite" />
                <ellipse cx="-4.5" cy="-1.5" rx="4.8" ry="3.2" fill="#F472B6" />
                <ellipse cx="4.5" cy="-1.5" rx="4.8" ry="3.2" fill="#F472B6" />
                <ellipse cx="-3" cy="2.5" rx="3" ry="2" fill="#38BDF8" />
                <ellipse cx="3" cy="2.5" rx="3" ry="2" fill="#38BDF8" />
              </g>
              <line x1="0" y1="-4" x2="0" y2="4" stroke="#FFF" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>
        ) : item.id === 'orbit_rings' ? (
          <g fill="none">
            <ellipse cx="14" cy="33" rx="6" ry="3" transform="rotate(-32 14 33)" stroke="#A78BFA" strokeWidth="1.8" opacity="0.6" />
            <ellipse cx="23" cy="25" rx="8.5" ry="4" transform="rotate(-32 23 25)" stroke="#38BDF8" strokeWidth="2.1" opacity="0.85" />
            <ellipse cx="33" cy="17" rx="10" ry="4.8" transform="rotate(-32 33 17)" stroke="#2DD4BF" strokeWidth="2.4">
              <animate attributeName="rx" values="8.5;11;8.5" dur="1.4s" repeatCount="indefinite" />
            </ellipse>
            <circle cx="39" cy="13" r="2.2" fill="#FDE047" />
          </g>
        ) : item.id === 'music_waves' ? (
          <g>
            <path d="M6 31 Q13 21 19 29 T32 21 T43 17" fill="none" stroke="#C084FC" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M6 34 Q13 24 19 32 T32 24 T43 20" fill="none" stroke="#38BDF8" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
            <g fill="#F472B6">
              <circle cx="29" cy="19" r="2.5" />
              <path d="M31.5 19 V10 L37 8.5 V16" fill="none" stroke="#F472B6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="34.8" cy="16.5" r="2.3" />
            </g>
          </g>
        ) : item.id === 'heart_ribbon' ? (
          <g>
            <path d="M6 35 Q16 24 25 27 T42 13" fill="none" stroke="#FB7185" strokeWidth="2.8" strokeLinecap="round" opacity="0.75" />
            <path d="M15 29 C12.5 27 11 25 11 23.2 C11 21.8 12.2 21 13.4 21 C14.2 21 14.7 21.5 15 22.1 C15.3 21.5 15.8 21 16.6 21 C17.8 21 19 21.8 19 23.2 C19 25 17.5 27 15 29 Z" fill="#F472B6" />
            <g>
              <animateTransform attributeName="transform" type="scale" values="1 1;1.12 1.12;1 1" dur="0.9s" repeatCount="indefinite" />
              <path d="M34 21 C30.5 18 28.5 15.5 28.5 13 C28.5 11.2 30 10 31.6 10 C32.7 10 33.5 10.6 34 11.5 C34.5 10.6 35.3 10 36.4 10 C38 10 39.5 11.2 39.5 13 C39.5 15.5 37.5 18 34 21 Z" fill="#FB7185" stroke="#FFF1F2" strokeWidth="1" />
            </g>
          </g>
        ) : item.id === 'phoenix_feathers' ? (
          <g>
            <path d="M7 36 Q18 28 28 22 T41 10" fill="none" stroke="#F97316" strokeWidth="2.6" strokeLinecap="round" opacity="0.65" />
            <path d="M12 31 Q15 23 22 21 Q20 29 12 31 Z" fill="#EF4444" stroke="#FDE047" strokeWidth="1" />
            <path d="M24 23 Q28 12 39 10 Q35 21 24 23 Z" fill="#FB923C" stroke="#FEF08A" strokeWidth="1.2">
              <animate attributeName="opacity" values="0.75;1;0.75" dur="0.9s" repeatCount="indefinite" />
            </path>
            <circle cx="38" cy="11" r="2.2" fill="#FEF08A">
              <animate attributeName="r" values="1.6;2.8;1.6" dur="0.8s" repeatCount="indefinite" />
            </circle>
          </g>
        ) : item.id === 'meteor_shower' ? (
          <g>
            <line x1="7" y1="36" x2="21" y2="25" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" opacity="0.75" />
            <line x1="15" y1="38" x2="36" y2="17" stroke="#67E8F9" strokeWidth="3.4" strokeLinecap="round" />
            <line x1="18" y1="35" x2="36" y2="17" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M36 10 L37.8 15.2 L43 17 L37.8 18.8 L36 24 L34.2 18.8 L29 17 L34.2 15.2 Z" fill="#FEF08A">
              <animate attributeName="opacity" values="0.6;1;0.6" dur="0.75s" repeatCount="indefinite" />
            </path>
          </g>
        ) : item.id === 'portal_sparks' ? (
          <g fill="none">
            <ellipse cx="14" cy="33" rx="5.5" ry="3" transform="rotate(-35 14 33)" stroke="#7C3AED" strokeWidth="2" opacity="0.7" />
            <ellipse cx="24" cy="25" rx="7.5" ry="4" transform="rotate(-35 24 25)" stroke="#A855F7" strokeWidth="2.2" />
            <ellipse cx="34" cy="17" rx="9" ry="4.6" transform="rotate(-35 34 17)" stroke="#22D3EE" strokeWidth="2.4">
              <animate attributeName="rx" values="7.5;10;7.5" dur="1.1s" repeatCount="indefinite" />
            </ellipse>
            <circle cx="34" cy="17" r="2.4" fill="#FFFFFF" />
            <circle cx="20" cy="17" r="1.4" fill="#E879F9">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="0.8s" repeatCount="indefinite" />
            </circle>
          </g>
        ) : (
          <g>
            <circle cx="10" cy="31" r="3.5" fill={accent} opacity="0.28" />
            <circle cx="17" cy="27" r="4.8" fill={accent} opacity="0.5" />
            <circle cx="25" cy="23" r="6" fill={accent} opacity="0.78" />
            <circle cx="34" cy="18" r="7.5" fill={accent} />
          </g>
        )}
      </svg>
    );
  }

  // Elimination effect icons
  return (
    <svg viewBox="0 0 48 48" className="w-10 h-10 shrink-0" aria-hidden="true">
      {item.id === 'lightning_bolt' ? (
        <path
          d="M27 7 L15 26 H23 L20 41 L34 21 H25 Z"
          fill="#38BDF8"
          stroke="#FFFFFF"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
      ) : item.id === 'void_implosion' ? (
        <g>
          <circle cx="24" cy="24" r="15" fill="none" stroke="#A78BFA" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="24" cy="24" r="9" fill="#1E1B4B" stroke="#FF2A6D" strokeWidth="2" />
          <circle cx="24" cy="24" r="3.5" fill="#FFFFFF" />
        </g>
      ) : item.id === 'pixel_shatter' ? (
        <g>
          <rect x="10" y="10" width="7" height="7" fill="#00F5D4" />
          <rect x="29" y="9" width="6" height="6" fill="#38BDF8" />
          <rect x="20" y="20" width="8" height="8" fill="#FFFFFF" />
          <rect x="11" y="30" width="6" height="6" fill="#38BDF8" />
          <rect x="30" y="29" width="7" height="7" fill="#00F5D4" />
        </g>
      ) : item.id === 'party_confetti' ? (
        <g>
          <rect x="11" y="12" width="8" height="3.5" rx="1" transform="rotate(-25 15 14)" fill="#FF2A6D" />
          <rect x="28" y="11" width="8" height="3.5" rx="1" transform="rotate(30 32 13)" fill="#00F5D4" />
          <rect x="19" y="22" width="9" height="4" rx="1" transform="rotate(15 24 24)" fill="#FFD166" />
          <rect x="11" y="31" width="8" height="3.5" rx="1" transform="rotate(35 15 33)" fill="#A78BFA" />
          <rect x="29" y="32" width="8" height="3.5" rx="1" transform="rotate(-20 33 34)" fill="#38BDF8" />
        </g>
      ) : item.id === 'heart_burst' ? (
        <g>
          <path
            d="M24 36 C16 30 11 24 11 18 C11 13.5 14.5 11 18 11 C20.8 11 22.8 12.6 24 14.8 C25.2 12.6 27.2 11 30 11 C33.5 11 37 13.5 37 18 C37 24 32 30 24 36 Z"
            fill="#FB7185"
            stroke="#FFF1F2"
            strokeWidth="1.5"
          />
        </g>
      ) : item.id === 'frost_shatter' ? (
        <g stroke="#7DD3FC" strokeWidth="2.2" strokeLinecap="round">
          <line x1="24" y1="8" x2="24" y2="40" />
          <line x1="8" y1="24" x2="40" y2="24" />
          <line x1="13" y1="13" x2="35" y2="35" />
          <line x1="35" y1="13" x2="13" y2="35" />
          <circle cx="24" cy="24" r="4" fill="#FFFFFF" stroke="#38BDF8" strokeWidth="1.5" />
        </g>
      ) : item.id === 'sakura_storm' ? (
        <g fill="#F9A8D4" stroke="#FDF2F8" strokeWidth="0.8">
          <ellipse cx="24" cy="13" rx="4" ry="7" />
          <ellipse cx="35" cy="22" rx="4" ry="7" transform="rotate(72 35 22)" />
          <ellipse cx="31" cy="34" rx="4" ry="7" transform="rotate(144 31 34)" />
          <ellipse cx="17" cy="34" rx="4" ry="7" transform="rotate(216 17 34)" />
          <ellipse cx="13" cy="22" rx="4" ry="7" transform="rotate(288 13 22)" />
          <circle cx="24" cy="24" r="3.2" fill="#FFD166" />
        </g>
      ) : item.id === 'matrix_rain' ? (
        <g fill="#22C55E">
          <rect x="11" y="9" width="4" height="8" rx="1" opacity="0.45" />
          <rect x="11" y="20" width="4" height="10" rx="1" />
          <rect x="22" y="13" width="4" height="9" rx="1" opacity="0.65" />
          <rect x="22" y="25" width="4" height="12" rx="1" fill="#86EFAC" />
          <rect x="33" y="8" width="4" height="11" rx="1" />
          <rect x="33" y="22" width="4" height="8" rx="1" opacity="0.5" />
        </g>
      ) : item.id === 'cosmic_firework' ? (
        <g strokeLinecap="round">
          <circle cx="24" cy="24" r="4" fill="#FFD166" />
          <path d="M24 7 V15 M24 33 V41 M7 24 H15 M33 24 H41" stroke="#F6C915" strokeWidth="2.4" />
          <path d="M12 12 L17 17 M31 31 L36 36 M36 12 L31 17 M17 31 L12 36" stroke="#F472B6" strokeWidth="2.2" />
          <circle cx="24" cy="7" r="2" fill="#00F5D4" />
          <circle cx="41" cy="24" r="2" fill="#38BDF8" />
          <circle cx="24" cy="41" r="2" fill="#C084FC" />
          <circle cx="7" cy="24" r="2" fill="#FF2A6D" />
        </g>
      ) : item.id === 'plasma_supernova' ? (
        <g>
          <circle cx="24" cy="24" r="16" fill="none" stroke="#FF2A6D" strokeWidth="1.5" opacity="0.65" />
          <circle cx="24" cy="24" r="11" fill="none" stroke="#FFD166" strokeWidth="2.2" />
          <path d="M24 12 L26.5 21.5 L36 24 L26.5 26.5 L24 36 L21.5 26.5 L12 24 L21.5 21.5 Z" fill="#FFFFFF" />
        </g>
      ) : item.id === 'ghost_ascend' ? (
        <g>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 2;0 -3;0 2" dur="1.4s" repeatCount="indefinite" />
            <path d="M15 33 V21 A9 9 0 0 1 33 21 V33 L29 29.5 L24 33 L19 29.5 Z" fill="#67E8F9" fillOpacity="0.82" stroke="#E0F2FE" strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="21" cy="21" r="1.7" fill="#0F172A" />
            <circle cx="27" cy="21" r="1.7" fill="#0F172A" />
          </g>
          <circle cx="12" cy="15" r="1.6" fill="#A5F3FC">
            <animate attributeName="opacity" values="0.2;1;0.2" dur="0.9s" repeatCount="indefinite" />
          </circle>
          <circle cx="36" cy="13" r="1.5" fill="#FFFFFF">
            <animate attributeName="opacity" values="1;0.2;1" dur="0.9s" repeatCount="indefinite" />
          </circle>
        </g>
      ) : item.id === 'rainbow_prism' ? (
        <g>
          <circle cx="24" cy="24" r="15" fill="none" stroke="#EC4899" strokeWidth="2" strokeDasharray="5 3">
            <animateTransform attributeName="transform" type="rotate" from="0 24 24" to="360 24 24" dur="2.8s" repeatCount="indefinite" />
          </circle>
          <polygon points="24,9 36,24 24,39 12,24" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
          <polygon points="24,14 32,24 24,34 16,24" fill="#FDE047" opacity="0.9">
            <animate attributeName="opacity" values="0.6;1;0.6" dur="1s" repeatCount="indefinite" />
          </polygon>
        </g>
      ) : item.id === 'dragon_breath' ? (
        <g>
          <circle cx="24" cy="24" r="14" fill="none" stroke="#EA580C" strokeWidth="2.4" strokeDasharray="6 3">
            <animateTransform attributeName="transform" type="rotate" from="0 24 24" to="-360 24 24" dur="2.2s" repeatCount="indefinite" />
          </circle>
          <path d="M24 8 Q34 17 31 28 Q27 36 24 38 Q21 36 17 28 Q14 17 24 8 Z" fill="#F97316" stroke="#FEF08A" strokeWidth="1.3" />
          <path d="M24 16 Q29 22 27 29 Q24 33 21 29 Q19 22 24 16 Z" fill="#FEF08A">
            <animate attributeName="opacity" values="0.7;1;0.7" dur="0.7s" repeatCount="indefinite" />
          </path>
        </g>
      ) : item.id === 'black_hole' ? (
        <g>
          <g>
            <animateTransform attributeName="transform" type="rotate" from="0 24 24" to="360 24 24" dur="2.4s" repeatCount="indefinite" />
            <ellipse cx="24" cy="24" rx="17" ry="6.5" fill="none" stroke="#F59E0B" strokeWidth="2.3" />
            <ellipse cx="24" cy="24" rx="13" ry="4.5" fill="none" stroke="#A855F7" strokeWidth="1.8" />
          </g>
          <circle cx="24" cy="24" r="7.5" fill="#090314" stroke="#E879F9" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="2.2" fill="#FFFFFF" opacity="0.85" />
        </g>
      ) : (
        <g>
          <circle cx="24" cy="24" r="12" fill="none" stroke="#FF2A6D" strokeWidth="2.2" />
          <path d="M24 8 V14 M24 34 V40 M8 24 H14 M34 24 H40 M13 13 L17 17 M31 31 L35 35 M35 13 L31 17 M17 31 L13 35" stroke="#FFD166" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

function TombstoneCosmeticIcon({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0 rounded-lg bg-[#1A0529] border border-white/10">
      <rect x="8" y="38" width="32" height="3" rx="1.5" fill="rgba(0,0,0,0.45)" />
      {id === 'mossy_slab' ? (
        <g>
          <path d="M13 39 V20 Q13 10 24 10 Q35 10 35 20 V39 Z" fill="#5C6B63" stroke="#25312B" strokeWidth="1.8" />
          <circle cx="17" cy="14" r="4.5" fill="#22C55E" />
          <circle cx="23" cy="12" r="4.5" fill="#16A34A" />
          <circle cx="29" cy="14" r="3.6" fill="#4ADE80" />
          <path d="M16 17 Q18 24 15 31 M28 16 Q30 23 27 29" fill="none" stroke="#4ADE80" strokeWidth="2" strokeLinecap="round" />
          <text x="24" y="29" textAnchor="middle" fill="#D1FAE5" fontSize="7.5" fontWeight="900">RIP</text>
        </g>
      ) : id === 'wooden_cross' ? (
        <g>
          <ellipse cx="24" cy="39" rx="12" ry="3.2" fill="#78350F" />
          <rect x="20.5" y="9" width="7" height="30" rx="1.5" fill="#92400E" stroke="#451A03" strokeWidth="1.6" />
          <rect x="12" y="15" width="24" height="6.5" rx="1.5" fill="#B45309" stroke="#451A03" strokeWidth="1.6" />
          <path d="M20 15 L28 21.5 M28 15 L20 21.5" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
        </g>
      ) : id === 'celtic_cross' ? (
        <g>
          <rect x="13" y="35" width="22" height="4" rx="1" fill="#64748B" stroke="#1E293B" strokeWidth="1.4" />
          <circle cx="24" cy="19" r="8.5" fill="none" stroke="#94A3B8" strokeWidth="3.2" />
          <rect x="20.5" y="8" width="7" height="28" rx="1" fill="#CBD5E1" stroke="#1E293B" strokeWidth="1.4" />
          <rect x="12" y="16" width="24" height="6" rx="1" fill="#CBD5E1" stroke="#1E293B" strokeWidth="1.4" />
          <circle cx="24" cy="19" r="2.8" fill="#10B981" />
        </g>
      ) : id === 'pixel_grave' ? (
        <g>
          <rect x="11" y="36" width="26" height="3" fill="#312E81" />
          <rect x="14" y="14" width="20" height="22" fill="#6366F1" stroke="#A5B4FC" strokeWidth="1.5" />
          <rect x="17" y="10" width="14" height="4" fill="#818CF8" />
          <rect x="19" y="19" width="3.5" height="3.5" fill="#F43F5E" />
          <rect x="25.5" y="19" width="3.5" height="3.5" fill="#F43F5E" />
          <rect x="18" y="22.5" width="12" height="3.5" fill="#F43F5E" />
          <rect x="20" y="26" width="8" height="2.5" fill="#F43F5E" />
          <rect x="22.5" y="28.5" width="3" height="2.5" fill="#F43F5E" />
        </g>
      ) : id === 'pirate_anchor' ? (
        <g>
          <circle cx="24" cy="10" r="3.5" fill="none" stroke="#F59E0B" strokeWidth="2.2" />
          <path d="M24 13.5 V35 M16 18 H32" stroke="#64748B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M14 28 A10 10 0 0 0 34 28" fill="none" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="24" r="4" fill="#F8FAFC" />
          <circle cx="22.5" cy="23.5" r="1" fill="#0F172A" />
          <circle cx="25.5" cy="23.5" r="1" fill="#0F172A" />
        </g>
      ) : id === 'viking_runestone' ? (
        <g>
          <polygon points="14,39 12,21 20,8 29,10 36,22 34,39" fill="#334155" stroke="#0F172A" strokeWidth="1.8" />
          <path d="M24 15 V33 M24 18 L29 22 L24 26 M24 23 L19 28" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      ) : id === 'cherry_shrine' ? (
        <g>
          <rect x="15" y="16" width="18" height="23" fill="#CBD5E1" stroke="#475569" strokeWidth="1.4" />
          <path d="M10 17 Q24 7 38 17 L35 20 H13 Z" fill="#F43F5E" />
          <rect x="20.5" y="23" width="7" height="10" rx="1" fill="#EC4899" />
          <circle cx="15" cy="23" r="3" fill="#FBCFE8" />
          <circle cx="33" cy="26" r="2.8" fill="#FBCFE8" />
          <circle cx="29" cy="13" r="2.4" fill="#F9A8D4" />
        </g>
      ) : id === 'sword_in_stone' ? (
        <g>
          <polygon points="11,39 14,27 24,23 35,28 37,39" fill="#64748B" stroke="#1E293B" strokeWidth="1.6" />
          <rect x="22" y="14" width="4" height="13" fill="#E2E8F0" />
          <rect x="15" y="13" width="18" height="3.2" rx="1" fill="#FACC15" />
          <rect x="22.3" y="7" width="3.4" height="6" fill="#7C2D12" />
          <circle cx="24" cy="6.5" r="2.8" fill="#FACC15" />
        </g>
      ) : id === 'skull_shrine' ? (
        <g>
          <rect x="14" y="23" width="20" height="16" fill="#1F2937" stroke="#7E22CE" strokeWidth="1.6" />
          <circle cx="24" cy="17" r="7.5" fill="#F1F5F9" />
          <rect x="19.5" y="21" width="9" height="4.5" rx="1" fill="#F1F5F9" />
          <circle cx="21" cy="16.5" r="2" fill="#C084FC" />
          <circle cx="27" cy="16.5" r="2" fill="#C084FC" />
          <rect x="21.5" y="22.5" width="1.2" height="2.6" fill="#0F172A" />
          <rect x="25.3" y="22.5" width="1.2" height="2.6" fill="#0F172A" />
        </g>
      ) : id === 'pharaoh_obelisk' ? (
        <g>
          <polygon points="15,39 18,14 24,7 30,14 33,39" fill="#EAB308" stroke="#422006" strokeWidth="1.6" />
          <rect x="18" y="18" width="12" height="2.8" fill="#2563EB" />
          <rect x="17" y="25" width="14" height="2.8" fill="#2563EB" />
          <rect x="16" y="32" width="16" height="2.8" fill="#2563EB" />
          <circle cx="24" cy="12.5" r="2.2" fill="#38BDF8" />
        </g>
      ) : id === 'crystal_spire' ? (
        <g>
          <polygon points="11,39 13,24 17,19 21,24 22,39" fill="#7E22CE" stroke="#F5D0FE" strokeWidth="1.2" />
          <polygon points="26,39 27,22 31,17 35,22 37,39" fill="#9333EA" stroke="#F5D0FE" strokeWidth="1.2" />
          <polygon points="17,39 19,16 24,8 29,16 31,39" fill="#C084FC" stroke="#FFFFFF" strokeWidth="1.3" />
        </g>
      ) : id === 'neon_holo' ? (
        <g>
          <rect x="13" y="34" width="22" height="5" rx="1" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.5" />
          <path d="M15 34 V19 Q15 10 24 10 Q33 10 33 19 V34 Z" fill="rgba(34,211,238,0.28)" stroke="#67E8F9" strokeWidth="1.8">
            <animate attributeName="opacity" values="0.65;1;0.65" dur="1.4s" repeatCount="indefinite" />
          </path>
          <line x1="17" y1="18" x2="31" y2="18" stroke="#A5F3FC" strokeWidth="1" opacity="0.6" />
          <line x1="17" y1="26" x2="31" y2="26" stroke="#A5F3FC" strokeWidth="1" opacity="0.6" />
          <text x="24" y="25" textAnchor="middle" fill="#E0F2FE" fontSize="7" fontWeight="900">RIP</text>
        </g>
      ) : id === 'cyber_terminal' ? (
        <g>
          <rect x="18" y="34" width="12" height="5" fill="#475569" />
          <rect x="11" y="11" width="26" height="23" rx="3" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.8" />
          <rect x="14" y="14" width="20" height="15" rx="1" fill="#022C22" />
          <text x="24" y="22" textAnchor="middle" fill="#34D399" fontSize="7.5" fontWeight="900">404</text>
          <text x="24" y="27.5" textAnchor="middle" fill="#6EE7B7" fontSize="5.2" fontWeight="800">
            KO
            <animate attributeName="opacity" values="0.3;1;0.3" dur="1s" repeatCount="indefinite" />
          </text>
        </g>
      ) : id === 'lava_obsidian' ? (
        <g>
          <path d="M13 39 V18 Q13 10 24 10 Q35 10 35 18 V39 Z" fill="#18181B" stroke="#F97316" strokeWidth="1.8" />
          <path d="M18 15 L24 22 L20 30 M24 22 L30 28 L27 36" fill="none" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round">
            <animate attributeName="opacity" values="0.55;1;0.55" dur="1.3s" repeatCount="indefinite" />
          </path>
        </g>
      ) : id === 'angel_statue' ? (
        <g>
          <path d="M20 26 Q5 12 10 32 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
          <path d="M28 26 Q43 12 38 32 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
          <path d="M16 39 V22 Q16 15 24 15 Q32 15 32 22 V39 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
          <ellipse cx="24" cy="10" rx="7" ry="2.4" fill="none" stroke="#FACC15" strokeWidth="2.2" />
        </g>
      ) : id === 'gold_monument' ? (
        <g>
          <rect x="11" y="35" width="26" height="4" rx="1" fill="#A16207" />
          <path d="M13 36 V19 Q13 9 24 9 Q35 9 35 19 V36 Z" fill="#FACC15" stroke="#713F12" strokeWidth="1.8" />
          <circle cx="24" cy="16" r="2.8" fill="#FFFFFF" />
          <text x="24" y="29" textAnchor="middle" fill="#713F12" fontSize="8" fontWeight="900">RIP</text>
        </g>
      ) : id === 'royal_throne' ? (
        <g>
          <path d="M13 39 V20 Q13 13 24 13 Q35 13 35 20 V39 Z" fill="#581C87" stroke="#FACC15" strokeWidth="2" />
          <polygon points="16,14 15,7 21,11 24,5 27,11 33,7 32,14" fill="#FACC15" />
          <circle cx="24" cy="26" r="3.5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.2" />
        </g>
      ) : id === 'ufo_beam_grave' ? (
        <g>
          <polygon points="20,15 28,15 35,38 13,38" fill="rgba(74,222,128,0.28)">
            <animate attributeName="opacity" values="0.3;0.85;0.3" dur="1.4s" repeatCount="indefinite" />
          </polygon>
          <path d="M17 39 V29 Q17 24 24 24 Q31 24 31 29 V39 Z" fill="#64748B" />
          <ellipse cx="24" cy="13" rx="11" ry="3.5" fill="#94A3B8" />
          <path d="M19 12 A5 5 0 0 1 29 12 Z" fill="#38BDF8" />
        </g>
      ) : id === 'dragon_totem' ? (
        <g>
          <polygon points="15,39 14,16 10,8 19,12 24,6 29,12 38,8 34,16 33,39" fill="#1E1B4B" stroke="#EF4444" strokeWidth="1.8" />
          <circle cx="20" cy="21" r="2.2" fill="#FDE047" />
          <circle cx="28" cy="21" r="2.2" fill="#FDE047" />
          <circle cx="24" cy="30" r="3.2" fill="#F97316">
            <animate attributeName="r" values="2.5;3.8;2.5" dur="1s" repeatCount="indefinite" />
          </circle>
        </g>
      ) : id === 'diamond_trophy' ? (
        <g>
          <rect x="15" y="33" width="18" height="6" rx="1" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.5" />
          <polygon points="24,6 35,20 24,33 13,20" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.6" />
          <polygon points="24,6 30,20 24,33 18,20" fill="#E0F2FE" opacity="0.45" />
          <circle cx="28" cy="13" r="2.3" fill="#FFFFFF">
            <animate attributeName="opacity" values="0.3;1;0.3" dur="1.1s" repeatCount="indefinite" />
          </circle>
        </g>
      ) : (
        <g>
          <rect x="11" y="35" width="26" height="4" rx="1" fill="#475569" />
          <path d="M13 36 V19 Q13 10 24 10 Q35 10 35 19 V36 Z" fill="#94A3B8" stroke="#1E293B" strokeWidth="1.8" />
          <text x="24" y="27" textAnchor="middle" fill="#1E293B" fontSize="8" fontWeight="900">RIP</text>
        </g>
      )}
    </svg>
  );
}

export function getTrailRingAccent(
  trail?: TrailCosmeticId | null
): { ringColor: string; glowColor: string } | null {
  switch (trail) {
    case 'neon_comet':
      return { ringColor: '#00F5D4', glowColor: 'rgba(0, 245, 212, 0.55)' };
    case 'blaze_fire':
      return { ringColor: '#FF6B00', glowColor: 'rgba(255, 107, 0, 0.6)' };
    case 'prism_ribbon':
      return { ringColor: '#C084FC', glowColor: 'rgba(192, 132, 252, 0.6)' };
    case 'glitch_pixels':
      return { ringColor: '#38BDF8', glowColor: 'rgba(56, 189, 248, 0.58)' };
    case 'royal_stardust':
      return { ringColor: '#FFD166', glowColor: 'rgba(255, 209, 102, 0.65)' };
    case 'bubble_pop':
      return { ringColor: '#67E8F9', glowColor: 'rgba(103, 232, 249, 0.58)' };
    case 'cherry_petals':
      return { ringColor: '#F9A8D4', glowColor: 'rgba(249, 168, 212, 0.62)' };
    case 'frost_crystals':
      return { ringColor: '#7DD3FC', glowColor: 'rgba(125, 211, 252, 0.62)' };
    case 'toxic_slime':
      return { ringColor: '#84CC16', glowColor: 'rgba(132, 204, 22, 0.6)' };
    case 'fart_cloud':
      return { ringColor: '#65A30D', glowColor: 'rgba(132, 204, 22, 0.68)' };
    case 'electric_arcs':
      return { ringColor: '#60A5FA', glowColor: 'rgba(96, 165, 250, 0.68)' };
    case 'galaxy_nebula':
      return { ringColor: '#A855F7', glowColor: 'rgba(168, 85, 247, 0.68)' };
    case 'double_helix':
      return { ringColor: '#38BDF8', glowColor: 'rgba(56, 189, 248, 0.72)' };
    case 'unicorn_rainbow':
      return { ringColor: '#F472B6', glowColor: 'rgba(244, 114, 182, 0.72)' };
    case 'devil_flames':
      return { ringColor: '#EF4444', glowColor: 'rgba(239, 68, 68, 0.74)' };
    case 'butterfly_swarm':
      return { ringColor: '#E879F9', glowColor: 'rgba(232, 121, 249, 0.68)' };
    case 'orbit_rings':
      return { ringColor: '#2DD4BF', glowColor: 'rgba(45, 212, 191, 0.72)' };
    case 'music_waves':
      return { ringColor: '#C084FC', glowColor: 'rgba(192, 132, 252, 0.68)' };
    case 'heart_ribbon':
      return { ringColor: '#FB7185', glowColor: 'rgba(251, 113, 133, 0.72)' };
    case 'phoenix_feathers':
      return { ringColor: '#FB923C', glowColor: 'rgba(251, 146, 60, 0.75)' };
    case 'meteor_shower':
      return { ringColor: '#38BDF8', glowColor: 'rgba(56, 189, 248, 0.75)' };
    case 'portal_sparks':
      return { ringColor: '#A855F7', glowColor: 'rgba(168, 85, 247, 0.76)' };
    default:
      return null;
  }
}

export function AvatarHatOverlay({
  hat,
  className = 'absolute inset-0 w-full h-full pointer-events-none overflow-visible',
}: {
  hat?: HatCosmeticId | null;
  className?: string;
}) {
  if (!hat || hat === 'none') return null;

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      style={{ overflow: 'visible' }}
      aria-hidden="true"
    >
      {hat === 'neon_crown' && (
        <g>
          <path
            d="M22 10 L18 -24 L38 -8 L50 -32 L62 -8 L82 -24 L78 10 Z"
            fill="#FFD166"
            stroke="#78350F"
            strokeWidth="4.5"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="-6" r="6" fill="#FF2A6D" stroke="#78350F" strokeWidth="2" />
        </g>
      )}

      {hat === 'cyber_horns' && (
        <g fill="#FF2A6D" stroke="#FFFFFF" strokeWidth="3.2" strokeLinejoin="round">
          <path d="M22 12 Q2 -12 24 -28 Q26 -6 38 6 Z" />
          <path d="M78 12 Q98 -12 76 -28 Q74 -6 62 6 Z" />
        </g>
      )}

      {hat === 'wizard_hat' && (
        <g>
          <ellipse
            cx="50"
            cy="7"
            rx="46"
            ry="11"
            fill="#7C3AED"
            stroke="#DDD6FE"
            strokeWidth="3.5"
          />
          <path
            d="M22 6 L54 -44 L78 6 Z"
            fill="#7C3AED"
            stroke="#DDD6FE"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M50 -24 L53 -16 L61 -13 L53 -10 L50 -2 L47 -10 L39 -13 L47 -16 Z"
            fill="#FFD166"
          />
        </g>
      )}

      {hat === 'arcade_cap' && (
        <g>
          <path
            d="M14 14 A36 32 0 0 1 86 14 Z"
            fill="#F6C915"
            stroke="#160524"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <rect
            x="66"
            y="4"
            width="30"
            height="11"
            rx="4"
            fill="#FF2A6D"
            stroke="#160524"
            strokeWidth="3"
          />
        </g>
      )}

      {hat === 'plasma_halo' && (
        <g>
          <ellipse
            cx="50"
            cy="-14"
            rx="36"
            ry="10"
            fill="none"
            stroke="#00F5D4"
            strokeWidth="8"
            opacity="0.35"
          />
          <ellipse
            cx="50"
            cy="-14"
            rx="36"
            ry="10"
            fill="none"
            stroke="#F6C915"
            strokeWidth="5"
          />
        </g>
      )}

      {hat === 'streamer_headset' && (
        <g>
          <path
            d="M3 46 A47 47 0 0 1 97 46"
            fill="none"
            stroke="#1E293B"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M6 45 A44 44 0 0 1 94 45"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <rect
            x="-7"
            y="32"
            width="15"
            height="34"
            rx="6"
            fill="#FF2A6D"
            stroke="#F6C915"
            strokeWidth="3.5"
          />
          <rect
            x="92"
            y="32"
            width="15"
            height="34"
            rx="6"
            fill="#FF2A6D"
            stroke="#F6C915"
            strokeWidth="3.5"
          />
        </g>
      )}

      {hat === 'pixel_visor' && (
        <g>
          <rect
            x="13"
            y="33"
            width="74"
            height="18"
            rx="4"
            fill="#160524"
            stroke="#334155"
            strokeWidth="2.5"
          />
          <rect x="20" y="37" width="22" height="9" rx="1.5" fill="#00F5D4" />
          <rect x="58" y="37" width="22" height="9" rx="1.5" fill="#00F5D4" />
        </g>
      )}

      {hat === 'party_hat' && (
        <g>
          <path
            d="M24 10 L50 -42 L76 10 Z"
            fill="#F472B6"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="-42" r="8" fill="#FFD166" stroke="#78350F" strokeWidth="2.5" />
          <circle cx="43" cy="-14" r="4.5" fill="#00F5D4" />
          <circle cx="58" cy="-4" r="4.5" fill="#FFD166" />
          <circle cx="51" cy="-26" r="3.5" fill="#FFFFFF" />
        </g>
      )}

      {hat === 'cat_ears' && (
        <g>
          <path
            d="M14 20 L10 -18 L40 4 Z"
            fill="#1E1B4B"
            stroke="#FB7185"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M86 20 L90 -18 L60 4 Z"
            fill="#1E1B4B"
            stroke="#FB7185"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path d="M18 13 L16 -8 L33 4 Z" fill="#FB7185" />
          <path d="M82 13 L84 -8 L67 4 Z" fill="#FB7185" />
        </g>
      )}

      {hat === 'beanie' && (
        <g>
          <circle cx="50" cy="-26" r="10" fill="#A7F3D0" stroke="#064E3B" strokeWidth="3.5" />
          <path
            d="M12 16 A38 34 0 0 1 88 16 Z"
            fill="#10B981"
            stroke="#064E3B"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <rect
            x="8"
            y="6"
            width="84"
            height="14"
            rx="7"
            fill="#34D399"
            stroke="#064E3B"
            strokeWidth="3.5"
          />
        </g>
      )}

      {hat === 'chef_toque' && (
        <g>
          <path
            d="M22 6 C8 -2 10 -22 28 -22 C32 -36 52 -40 62 -28 C78 -32 92 -18 82 -2 C84 4 82 6 78 6 Z"
            fill="#F8FAFC"
            stroke="#475569"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect
            x="22"
            y="2"
            width="56"
            height="13"
            rx="3"
            fill="#E2E8F0"
            stroke="#475569"
            strokeWidth="3.2"
          />
        </g>
      )}

      {hat === 'pirate_hat' && (
        <g>
          <path
            d="M4 16 Q26 -18 50 -22 Q74 -18 96 16 Q72 6 50 10 Q28 6 4 16 Z"
            fill="#1E1B2E"
            stroke="#F59E0B"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="-6" r="6.5" fill="#F8FAFC" />
          <path d="M42 2 L58 -12 M42 -12 L58 2" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}

      {hat === 'top_hat' && (
        <g>
          <rect
            x="24"
            y="-36"
            width="52"
            height="42"
            rx="5"
            fill="#1E1B2E"
            stroke="#C084FC"
            strokeWidth="3.5"
          />
          <rect x="24" y="-6" width="52" height="10" fill="#F6C915" />
          <rect
            x="8"
            y="3"
            width="84"
            height="10"
            rx="5"
            fill="#1E1B2E"
            stroke="#C084FC"
            strokeWidth="3.2"
          />
        </g>
      )}

      {hat === 'viking_helm' && (
        <g>
          <path
            d="M14 14 A36 32 0 0 1 86 14 Z"
            fill="#94A3B8"
            stroke="#1E293B"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <rect x="10" y="6" width="80" height="10" rx="3" fill="#F6C915" stroke="#1E293B" strokeWidth="3" />
          <path
            d="M14 4 Q-14 -6 -4 -34 Q4 -12 24 -4 Z"
            fill="#FEF3C7"
            stroke="#78350F"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M86 4 Q114 -6 104 -34 Q96 -12 76 -4 Z"
            fill="#FEF3C7"
            stroke="#78350F"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === 'cowboy_hat' && (
        <g>
          <path
            d="M2 12 Q50 24 98 12 Q88 2 74 4 L66 -22 Q50 -10 34 -22 L26 4 Q12 2 2 12 Z"
            fill="#B45309"
            stroke="#FDE68A"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect x="27" y="-2" width="46" height="8" rx="2" fill="#F6C915" />
          <circle cx="50" cy="2" r="4" fill="#78350F" />
        </g>
      )}

      {hat === 'astro_helmet' && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="54"
            fill="rgba(56, 189, 248, 0.16)"
            stroke="#38BDF8"
            strokeWidth="5"
          />
          <path
            d="M18 22 A38 38 0 0 1 62 12"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.82"
          />
        </g>
      )}

      {hat === 'samurai_kabuto' && (
        <g>
          <path
            d="M10 18 A40 34 0 0 1 90 18 L96 28 L4 28 Z"
            fill="#991B1B"
            stroke="#F6C915"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M50 -4 L16 -34 L38 -4 L50 -18 L62 -4 L84 -34 L50 -4 Z"
            fill="#F6C915"
            stroke="#78350F"
            strokeWidth="3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === 'propeller_cap' && (
        <g>
          <path d="M14 14 A36 32 0 0 1 50 -18 L50 14 Z" fill="#EF4444" stroke="#1E293B" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M50 -18 A36 32 0 0 1 86 14 L50 14 Z" fill="#3B82F6" stroke="#1E293B" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M32 14 A18 32 0 0 1 68 14 Z" fill="#FACC15" stroke="#1E293B" strokeWidth="3.2" strokeLinejoin="round" />
          <line x1="50" y1="-18" x2="50" y2="-32" stroke="#CBD5E1" strokeWidth="5" strokeLinecap="round" />
          <g transform="translate(50 -32)">
            <g>
              <animateTransform
                attributeName="transform"
                type="scale"
                values="1 1;0.18 1;1 1"
                dur="0.45s"
                repeatCount="indefinite"
              />
              <ellipse cx="-18" cy="0" rx="18" ry="5.5" fill="#22C55E" stroke="#064E3B" strokeWidth="2.8" />
              <ellipse cx="18" cy="0" rx="18" ry="5.5" fill="#FACC15" stroke="#78350F" strokeWidth="2.8" />
            </g>
          </g>
          <circle cx="50" cy="-32" r="5.5" fill="#EF4444" stroke="#FFFFFF" strokeWidth="2" />
        </g>
      )}

      {hat === 'frog_hat' && (
        <g>
          <path d="M12 18 A38 32 0 0 1 88 18 Z" fill="#22C55E" stroke="#14532D" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="28" cy="-16" r="14" fill="#22C55E" stroke="#14532D" strokeWidth="3.5" />
          <circle cx="72" cy="-16" r="14" fill="#22C55E" stroke="#14532D" strokeWidth="3.5" />
          <circle cx="28" cy="-16" r="8.5" fill="#FFFFFF" />
          <circle cx="72" cy="-16" r="8.5" fill="#FFFFFF" />
          <circle cx="30" cy="-16" r="4.5" fill="#0F172A" />
          <circle cx="70" cy="-16" r="4.5" fill="#0F172A" />
          <circle cx="22" cy="8" r="5" fill="#FB7185" opacity="0.85" />
          <circle cx="78" cy="8" r="5" fill="#FB7185" opacity="0.85" />
        </g>
      )}

      {hat === 'santa_hat' && (
        <g>
          <path
            d="M14 12 C16 -24 54 -34 86 -12 C94 -6 96 4 92 8 C76 -6 66 2 84 12 Z"
            fill="#DC2626"
            stroke="#7F1D1D"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
          <rect x="8" y="6" width="80" height="15" rx="7.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="3" />
          <circle cx="94" cy="4" r="10" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="3" />
        </g>
      )}

      {hat === 'bucket_hat' && (
        <g>
          <path
            d="M20 8 L28 -18 Q50 -23 72 -18 L80 8 Z"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect x="22" y="-3" width="56" height="9" fill="#0EA5E9" />
          <path
            d="M2 18 Q50 4 98 18 L82 6 Q50 1 18 6 Z"
            fill="#FBBF24"
            stroke="#78350F"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === 'grad_cap' && (
        <g>
          <rect x="24" y="-2" width="52" height="16" rx="3" fill="#1E1B4B" stroke="#6366F1" strokeWidth="3" />
          <polygon
            points="50,-32 98,-12 50,8 2,-12"
            fill="#312E81"
            stroke="#A5B4FC"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M50 -12 L88 -4 L88 22" fill="none" stroke="#FACC15" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="88" cy="24" r="6" fill="#FACC15" stroke="#78350F" strokeWidth="2" />
        </g>
      )}

      {hat === 'jester_hat' && (
        <g>
          <path d="M24 12 Q-4 -8 2 -28 Q22 -18 40 -4 Z" fill="#9333EA" stroke="#FDE047" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M76 12 Q104 -8 98 -28 Q78 -18 60 -4 Z" fill="#EC4899" stroke="#FDE047" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M32 10 Q48 -38 66 -26 Q58 -10 68 10 Z" fill="#06B6D4" stroke="#FDE047" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx="2" cy="-28" r="7" fill="#FACC15" stroke="#78350F" strokeWidth="2" />
          <circle cx="66" cy="-26" r="7" fill="#FACC15" stroke="#78350F" strokeWidth="2" />
          <circle cx="98" cy="-28" r="7" fill="#FACC15" stroke="#78350F" strokeWidth="2" />
        </g>
      )}

      {hat === 'sombrero' && (
        <g>
          <path d="M28 6 Q50 -36 72 6 Z" fill="#FBBF24" stroke="#9A3412" strokeWidth="3.5" strokeLinejoin="round" />
          <ellipse cx="50" cy="10" rx="54" ry="13" fill="#F59E0B" stroke="#9A3412" strokeWidth="3.8" />
          <path
            d="M8 10 L20 5 L34 14 L50 5 L66 14 L80 5 L92 10"
            fill="none"
            stroke="#EF4444"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="21" r="3.5" fill="#10B981" />
          <circle cx="50" cy="24" r="3.5" fill="#EF4444" />
          <circle cx="80" cy="21" r="3.5" fill="#3B82F6" />
        </g>
      )}

      {hat === 'detective_hat' && (
        <g>
          <path d="M18 12 A32 28 0 0 1 82 12 Z" fill="#A16207" stroke="#451A03" strokeWidth="3.8" />
          <path d="M0 14 Q14 5 26 11 Q14 20 0 14 Z" fill="#78350F" stroke="#451A03" strokeWidth="3" strokeLinejoin="round" />
          <path d="M100 14 Q86 5 74 11 Q86 20 100 14 Z" fill="#78350F" stroke="#451A03" strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 -16 L50 12 M34 -11 L34 12 M66 -11 L66 12 M22 0 H78" stroke="#FDE68A" strokeWidth="2.2" opacity="0.55" />
          <circle cx="50" cy="-16" r="5" fill="#451A03" />
        </g>
      )}

      {hat === 'flower_crown' && (
        <g>
          <path d="M10 12 Q50 -4 90 12" fill="none" stroke="#22C55E" strokeWidth="10" strokeLinecap="round" />
          <circle cx="20" cy="8" r="10.5" fill="#FB7185" stroke="#881337" strokeWidth="2.2" />
          <circle cx="20" cy="8" r="3.8" fill="#FEF08A" />
          <circle cx="50" cy="1" r="12" fill="#FACC15" stroke="#854D0E" strokeWidth="2.2" />
          <circle cx="50" cy="1" r="4.2" fill="#F97316" />
          <circle cx="80" cy="8" r="10.5" fill="#C084FC" stroke="#581C87" strokeWidth="2.2" />
          <circle cx="80" cy="8" r="3.8" fill="#FEF08A" />
          <circle cx="35" cy="4" r="7.5" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="2" />
          <circle cx="65" cy="4" r="7.5" fill="#F472B6" stroke="#831843" strokeWidth="2" />
        </g>
      )}

      {hat === 'pharaoh_nemes' && (
        <g>
          <path
            d="M4 36 L16 -12 Q50 -26 84 -12 L96 36 L80 36 L78 10 Q50 2 22 10 L20 36 Z"
            fill="#F6C915"
            stroke="#78350F"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
          <path
            d="M18 -2 H82 M14 10 H24 M76 10 H86 M10 22 H21 M79 22 H90"
            stroke="#1D4ED8"
            strokeWidth="5.5"
          />
          <path
            d="M50 -2 L44 -20 Q50 -28 56 -20 Z"
            fill="#FACC15"
            stroke="#92400E"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="-16" r="2.6" fill="#EF4444" />
        </g>
      )}

      {hat === 'unicorn_horn' && (
        <g>
          {/* Pastel unicorn ears */}
          <path d="M12 20 L6 -14 L34 4 Z" fill="#FDF2F8" stroke="#F472B6" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M88 20 L94 -14 L66 4 Z" fill="#FDF2F8" stroke="#F472B6" strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M15 12 L13 -4 L27 5 Z" fill="#F9A8D4" />
          <path d="M85 12 L87 -4 L73 5 Z" fill="#F9A8D4" />
          {/* Pastel cloud-mane tufts */}
          <circle cx="32" cy="8" r="10" fill="#A78BFA" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="68" cy="8" r="10" fill="#67E8F9" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="50" cy="10" r="11" fill="#F472B6" stroke="#FFFFFF" strokeWidth="2" />
          {/* Spiraled iridescent horn */}
          <path d="M38 6 L50 -46 L62 6 Z" fill="#FEF08A" stroke="#F59E0B" strokeWidth="3.2" strokeLinejoin="round" />
          <path d="M41 -4 L58 -10 M44 -16 L56 -21 M46 -28 L54 -32" stroke="#EC4899" strokeWidth="3.2" strokeLinecap="round" />
          {/* Animated magic sparkles */}
          <path d="M22 -24 L25 -32 L28 -24 L36 -21 L28 -18 L25 -10 L22 -18 L14 -21 Z" fill="#67E8F9">
            <animate attributeName="opacity" values="0.15;1;0.15" dur="1.4s" repeatCount="indefinite" />
          </path>
          <path d="M74 -30 L76.5 -36 L79 -30 L85 -27.5 L79 -25 L76.5 -19 L74 -25 L68 -27.5 Z" fill="#FDE047">
            <animate attributeName="opacity" values="1;0.15;1" dur="1.15s" repeatCount="indefinite" />
          </path>
        </g>
      )}

      {hat === 'devil_set' && (
        <g>
          {/* Animated swishing crimson devil tail curling out from lower-right */}
          <g>
            <animateTransform
              attributeName="transform"
              type="rotate"
              values="-12 86 78;14 86 78;-12 86 78"
              dur="1.35s"
              repeatCount="indefinite"
            />
            <path
              d="M84 80 Q114 86 116 58 Q118 40 102 44"
              fill="none"
              stroke="#DC2626"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M84 80 Q114 86 116 58 Q118 40 102 44"
              fill="none"
              stroke="#FCA5A5"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.65"
            />
            <polygon
              points="92,40 112,34 106,54"
              fill="#DC2626"
              stroke="#FCA5A5"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
          </g>
          {/* Curved fiery crimson horns */}
          <path
            d="M20 14 Q-4 -10 14 -34 Q22 -12 36 6 Z"
            fill="#DC2626"
            stroke="#FCA5A5"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M80 14 Q104 -10 86 -34 Q78 -12 64 6 Z"
            fill="#DC2626"
            stroke="#FCA5A5"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === 'flaming_crown' && (
        <g>
          <g transform="translate(50 4)">
            <g>
              <animateTransform attributeName="transform" type="scale" values="1 0.88;1 1.14;0.96 0.95;1 1.1;1 0.88" dur="0.8s" repeatCount="indefinite" />
              <path
                d="M-32 0 Q-38 -28 -20 -20 Q-12 -48 0 -30 Q12 -48 20 -20 Q38 -28 32 0 Z"
                fill="#F97316"
                opacity="0.92"
              />
              <path
                d="M-22 0 Q-22 -22 -10 -14 Q0 -38 10 -14 Q22 -22 22 0 Z"
                fill="#FDE047"
              />
            </g>
          </g>
          <path
            d="M20 12 L16 -16 L36 -2 L50 -24 L64 -2 L84 -16 L80 12 Z"
            fill="#FACC15"
            stroke="#9A3412"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <circle cx="50" cy="-2" r="5.5" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
        </g>
      )}

      {hat === 'angel_wings' && (
        <g>
          {/* Bobbing radiant halo */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="1.8s" repeatCount="indefinite" />
            <ellipse cx="50" cy="-16" rx="32" ry="9" fill="none" stroke="#FDE047" strokeWidth="7" opacity="0.32" />
            <ellipse cx="50" cy="-16" rx="32" ry="9" fill="none" stroke="#FEF08A" strokeWidth="4.5" />
          </g>
          {/* Left flapping wing */}
          <g>
            <animateTransform attributeName="transform" type="rotate" values="-16 8 48;10 8 48;-16 8 48" dur="1.3s" repeatCount="indefinite" />
            <path
              d="M10 42 Q-26 14 -20 -4 Q-4 8 6 22 Q-24 26 -14 44 Q-2 42 8 52 Q-14 54 -6 66 Q4 62 12 58 Z"
              fill="#F8FAFC"
              stroke="#BAE6FD"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
          {/* Right flapping wing */}
          <g>
            <animateTransform attributeName="transform" type="rotate" values="16 92 48;-10 92 48;16 92 48" dur="1.3s" repeatCount="indefinite" />
            <path
              d="M90 42 Q126 14 120 -4 Q104 8 94 22 Q124 26 114 44 Q102 42 92 52 Q114 54 106 66 Q96 62 88 58 Z"
              fill="#F8FAFC"
              stroke="#BAE6FD"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}

      {hat === 'ufo_beam' && (
        <g>
          <polygon points="30,-12 70,-12 88,48 12,48" fill="#34D399" opacity="0.22">
            <animate attributeName="opacity" values="0.12;0.34;0.12" dur="1.2s" repeatCount="indefinite" />
          </polygon>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0" dur="1.7s" repeatCount="indefinite" />
            <path d="M30 -18 A20 16 0 0 1 70 -18 Z" fill="#67E8F9" stroke="#0E7490" strokeWidth="3" />
            <ellipse cx="50" cy="-15" rx="38" ry="10.5" fill="#94A3B8" stroke="#334155" strokeWidth="3.2" />
            <circle cx="27" cy="-15" r="3.6" fill="#34D399">
              <animate attributeName="opacity" values="1;0.3;1" dur="0.7s" repeatCount="indefinite" />
            </circle>
            <circle cx="50" cy="-12" r="3.6" fill="#FDE047">
              <animate attributeName="opacity" values="0.3;1;0.3" dur="0.7s" repeatCount="indefinite" />
            </circle>
            <circle cx="73" cy="-15" r="3.6" fill="#F472B6">
              <animate attributeName="opacity" values="1;0.3;1" dur="0.7s" repeatCount="indefinite" />
            </circle>
          </g>
        </g>
      )}

      {hat === 'orbiting_stars' && (
        <g>
          <ellipse cx="50" cy="-12" rx="46" ry="13" fill="none" stroke="#FDE047" strokeWidth="2.8" strokeDasharray="7 6" opacity="0.6" />
          <circle cx="6" cy="-12" r="7.5" fill="#FDE047" stroke="#FFFFFF" strokeWidth="2">
            <animate attributeName="cx" values="4;50;96;50;4" dur="2.3s" repeatCount="indefinite" />
            <animate attributeName="cy" values="-12;1;-12;-25;-12" dur="2.3s" repeatCount="indefinite" />
          </circle>
          <circle cx="94" cy="-12" r="6.5" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="2">
            <animate attributeName="cx" values="96;50;4;50;96" dur="2.3s" repeatCount="indefinite" />
            <animate attributeName="cy" values="-12;-25;-12;1;-12" dur="2.3s" repeatCount="indefinite" />
          </circle>
          <circle cx="50" cy="-25" r="5.8" fill="#F472B6" stroke="#FFFFFF" strokeWidth="1.8">
            <animate attributeName="cx" values="50;96;50;4;50" dur="2.3s" repeatCount="indefinite" />
            <animate attributeName="cy" values="-25;-12;1;-12;-25" dur="2.3s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {hat === 'thunder_cloud' && (
        <g>
          <path d="M53 -6 L38 14 H50 L42 32 L64 8 H51 Z" fill="#FACC15" stroke="#FEF08A" strokeWidth="2" strokeLinejoin="round">
            <animate attributeName="opacity" values="0.1;1;0.2;1;0.1" dur="1.45s" repeatCount="indefinite" />
          </path>
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur="1.8s" repeatCount="indefinite" />
            <path
              d="M18 0 A14 14 0 0 1 26 -24 A19 19 0 0 1 62 -28 A16 16 0 0 1 84 -12 A12 12 0 0 1 80 0 Z"
              fill="#475569"
              stroke="#94A3B8"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}

      {hat === 'halo_horns' && (
        <g>
          {/* Curved crimson demon horns */}
          <path
            d="M19 12 Q-4 -10 16 -34 Q24 -10 38 4 Z"
            fill="#DC2626"
            stroke="#FCA5A5"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M81 12 Q104 -10 84 -34 Q76 -10 62 4 Z"
            fill="#DC2626"
            stroke="#FCA5A5"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Bobbing glowing golden angel halo */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0" dur="1.7s" repeatCount="indefinite" />
            <ellipse cx="50" cy="-22" rx="30" ry="8.5" fill="none" stroke="#FACC15" strokeWidth="8.5" opacity="0.34" />
            <ellipse cx="50" cy="-22" rx="30" ry="8.5" fill="none" stroke="#FEF08A" strokeWidth="4.6" />
            <circle cx="20" cy="-22" r="3.4" fill="#FFFFFF">
              <animate attributeName="opacity" values="0.2;1;0.2" dur="1.1s" repeatCount="indefinite" />
            </circle>
            <circle cx="80" cy="-22" r="3.2" fill="#FDE047">
              <animate attributeName="opacity" values="1;0.2;1" dur="1.1s" repeatCount="indefinite" />
            </circle>
          </g>
        </g>
      )}

      {hat === 'fairy_wings' && (
        <g>
          {/* Left fluttering translucent fairy wing */}
          <g>
            <animateTransform attributeName="transform" type="rotate" values="-18 8 48;14 8 48;-18 8 48" dur="1.15s" repeatCount="indefinite" />
            <path
              d="M10 46 Q-30 12 -22 -8 Q-2 -4 10 26 Q-26 30 -18 52 Q-6 56 10 49 Z"
              fill="#F0ABFC"
              fillOpacity="0.78"
              stroke="#E879F9"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M10 49 Q-22 54 -14 74 Q-2 74 10 56 Z"
              fill="#67E8F9"
              fillOpacity="0.75"
              stroke="#A78BFA"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M8 45 Q-10 24 -16 4" fill="none" stroke="#FDF4FF" strokeWidth="1.6" opacity="0.8" />
          </g>
          {/* Right fluttering translucent fairy wing */}
          <g>
            <animateTransform attributeName="transform" type="rotate" values="18 92 48;-14 92 48;18 92 48" dur="1.15s" repeatCount="indefinite" />
            <path
              d="M90 46 Q130 12 122 -8 Q102 -4 90 26 Q126 30 118 52 Q106 56 90 49 Z"
              fill="#F0ABFC"
              fillOpacity="0.78"
              stroke="#E879F9"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <path
              d="M90 49 Q122 54 114 74 Q102 74 90 56 Z"
              fill="#67E8F9"
              fillOpacity="0.75"
              stroke="#A78BFA"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path d="M92 45 Q110 24 116 4" fill="none" stroke="#FDF4FF" strokeWidth="1.6" opacity="0.8" />
          </g>
          {/* Twinkling pixie dust */}
          <circle cx="-12" cy="8" r="3.6" fill="#FEF08A">
            <animate attributeName="opacity" values="0.15;1;0.15" dur="0.9s" repeatCount="indefinite" />
          </circle>
          <circle cx="112" cy="12" r="3.4" fill="#67E8F9">
            <animate attributeName="opacity" values="1;0.15;1" dur="0.9s" repeatCount="indefinite" />
          </circle>
          <circle cx="-8" cy="68" r="2.8" fill="#F9A8D4">
            <animate attributeName="opacity" values="0.2;1;0.2" dur="1.2s" repeatCount="indefinite" />
          </circle>
          <circle cx="108" cy="68" r="2.8" fill="#FEF08A">
            <animate attributeName="opacity" values="1;0.2;1" dur="1.2s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {hat === 'bikini' && (
        <g>
          {/* Halter neck straps & side strings */}
          <path d="M34 62 L40 48 M66 62 L60 48" stroke="#FB7185" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 74 Q50 78 88 74" fill="none" stroke="#FB7185" strokeWidth="3.2" strokeLinecap="round" />
          {/* Left & right bikini cups */}
          <path
            d="M20 75 Q34 54 47 75 Q34 79 20 75 Z"
            fill="#F43F5E"
            stroke="#FDE68A"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M53 75 Q66 54 80 75 Q66 79 53 75 Z"
            fill="#F43F5E"
            stroke="#FDE68A"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Cute hibiscus gold center tie */}
          <circle cx="50" cy="75" r="3.5" fill="#FDE047" stroke="#F43F5E" strokeWidth="1.5" />
          {/* Matching bikini bottoms */}
          <path d="M22 86 L16 83 M78 86 L84 83" stroke="#FB7185" strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M24 85 Q50 90 76 85 L58 99 Q50 101 42 99 Z"
            fill="#F43F5E"
            stroke="#FDE68A"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </g>
      )}

      {hat === 'cyber_cat_ears' && (
        <g>
          {/* Floating neon headband */}
          <path d="M18 14 Q50 -4 82 14" fill="none" stroke="#22D3EE" strokeWidth="4.5" strokeLinecap="round" />
          {/* Left holo cat ear + equalizer bars */}
          <path d="M18 12 L13 -24 L42 -3 Z" fill="#0891B2" fillOpacity="0.48" stroke="#22D3EE" strokeWidth="3.2" strokeLinejoin="round" />
          <rect x="20" y="-10" width="4" height="12" rx="1.2" fill="#F472B6">
            <animate attributeName="height" values="5;14;5" dur="0.7s" repeatCount="indefinite" />
            <animate attributeName="y" values="-3;-12;-3" dur="0.7s" repeatCount="indefinite" />
          </rect>
          <rect x="27" y="-7" width="4" height="9" rx="1.2" fill="#67E8F9">
            <animate attributeName="height" values="12;5;12" dur="0.62s" repeatCount="indefinite" />
            <animate attributeName="y" values="-10;-3;-10" dur="0.62s" repeatCount="indefinite" />
          </rect>
          {/* Right holo cat ear + equalizer bars */}
          <path d="M82 12 L87 -24 L58 -3 Z" fill="#0891B2" fillOpacity="0.48" stroke="#22D3EE" strokeWidth="3.2" strokeLinejoin="round" />
          <rect x="69" y="-7" width="4" height="9" rx="1.2" fill="#67E8F9">
            <animate attributeName="height" values="5;12;5" dur="0.62s" repeatCount="indefinite" />
            <animate attributeName="y" values="-3;-10;-3" dur="0.62s" repeatCount="indefinite" />
          </rect>
          <rect x="76" y="-10" width="4" height="12" rx="1.2" fill="#F472B6">
            <animate attributeName="height" values="14;5;14" dur="0.7s" repeatCount="indefinite" />
            <animate attributeName="y" values="-12;-3;-12" dur="0.7s" repeatCount="indefinite" />
          </rect>
        </g>
      )}

      {hat === 'dragon_horns' && (
        <g>
          {/* Sweeping obsidian-gold dragon horns */}
          <path
            d="M24 14 Q-4 -4 0 -32 Q12 -20 18 -14 Q23 -24 34 2 Z"
            fill="#1E1B4B"
            stroke="#F97316"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M76 14 Q104 -4 100 -32 Q88 -20 82 -14 Q77 -24 66 2 Z"
            fill="#1E1B4B"
            stroke="#F97316"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path d="M9 -12 L22 -6 M91 -12 L78 -6" stroke="#FDE047" strokeWidth="2.8" strokeLinecap="round" />
          {/* Rising fiery embers */}
          <circle cx="10" cy="-22" r="3.4" fill="#FDE047">
            <animate attributeName="cy" values="-12;-36;-12" dur="1.25s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.2;1;0.2" dur="1.25s" repeatCount="indefinite" />
          </circle>
          <circle cx="90" cy="-20" r="3.4" fill="#FB923C">
            <animate attributeName="cy" values="-10;-34;-10" dur="1.1s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="1;0.2;1" dur="1.1s" repeatCount="indefinite" />
          </circle>
          <circle cx="50" cy="-16" r="3" fill="#EF4444">
            <animate attributeName="cy" values="-4;-28;-4" dur="1.4s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.2;1;0.2" dur="1.4s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {hat === 'cosmic_ring' && (
        <g>
          {/* Tilted Saturn nebula ring wrapping the avatar */}
          <g transform="rotate(-18 50 50)">
            <ellipse cx="50" cy="50" rx="68" ry="18" fill="none" stroke="#A855F7" strokeWidth="9" opacity="0.34" />
            <ellipse cx="50" cy="50" rx="68" ry="18" fill="none" stroke="#E879F9" strokeWidth="3.6" />
            <ellipse cx="50" cy="50" rx="58" ry="14" fill="none" stroke="#38BDF8" strokeWidth="2.2" strokeDasharray="8 6" />
          </g>
          {/* Orbiting twin moons */}
          <circle cx="-12" cy="70" r="6" fill="#FEF08A" stroke="#F59E0B" strokeWidth="1.6">
            <animate attributeName="cx" values="-14;114;-14" dur="2.5s" repeatCount="indefinite" />
            <animate attributeName="cy" values="70;30;70" dur="2.5s" repeatCount="indefinite" />
          </circle>
          <circle cx="112" cy="30" r="4.5" fill="#67E8F9" stroke="#FFFFFF" strokeWidth="1.2">
            <animate attributeName="cx" values="114;-14;114" dur="2.5s" repeatCount="indefinite" />
            <animate attributeName="cy" values="30;70;30" dur="2.5s" repeatCount="indefinite" />
          </circle>
        </g>
      )}

      {hat === 'phoenix_crest' && (
        <g>
          {/* Living golden-crimson phoenix crest feathers */}
          <g>
            <animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur="0.95s" repeatCount="indefinite" />
            <path d="M28 12 Q6 -16 20 -36 Q30 -18 38 4 Z" fill="#DC2626" stroke="#FDBA74" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M72 12 Q94 -16 80 -36 Q70 -18 62 4 Z" fill="#DC2626" stroke="#FDBA74" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M35 8 Q50 -46 65 8 Z" fill="#F97316" stroke="#FEF08A" strokeWidth="2.8" strokeLinejoin="round" />
            <path d="M42 6 Q50 -28 58 6 Z" fill="#FEF08A" />
          </g>
          {/* Golden brow circlet */}
          <path d="M22 10 Q50 2 78 10" fill="none" stroke="#FACC15" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="50" cy="6" r="4.5" fill="#EF4444" stroke="#FEF08A" strokeWidth="1.6" />
          <circle cx="50" cy="-38" r="3.4" fill="#FEF08A">
            <animate attributeName="opacity" values="0.2;1;0.2" dur="0.75s" repeatCount="indefinite" />
          </circle>
        </g>
      )}
    </svg>
  );
}

interface LoadoutSummaryBadgeProps {
  username: string;
  loadout: PlayerLoadout;
  avatarUrl?: string | null;
}

export function LoadoutPreviewHeader({ username, loadout, avatarUrl }: LoadoutSummaryBadgeProps) {
  const displayName = username.replace(/^@/, '').trim() || 'Player';
  const avatarSrc = avatarUrl || generateProfilePicture(displayName);
  const trailAccent = getTrailRingAccent(loadout.trail);
  const formatName = (val: string) =>
    val
      .split('_')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');

  return (
    <div className="flex items-center gap-3.5 px-3 py-3 rounded-xl bg-[#27093D] border border-[#D4A437]/35">
      <div
        className="relative w-13 h-13 mt-2 rounded-full bg-[#180424] flex items-center justify-center border-2 shrink-0"
        style={{
          borderColor: trailAccent ? trailAccent.ringColor : '#F6C915',
          boxShadow: trailAccent
            ? `0 0 14px ${trailAccent.glowColor}`
            : '0 0 8px rgba(246, 201, 21, 0.35)',
        }}
      >
        <img
          src={avatarSrc}
          alt={displayName}
          referrerPolicy="no-referrer"
          className="w-full h-full rounded-full object-cover"
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.dataset.fallbackApplied) {
              img.dataset.fallbackApplied = '1';
              img.src = generateProfilePicture(displayName);
            }
          }}
        />
        <AvatarHatOverlay hat={loadout.hat} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-extrabold text-white truncate">
          {displayName}
        </div>
        <div className="text-[10.5px] text-purple-200/80 truncate mt-0.5">
          Hat: <span className="text-[#F6C915] font-semibold">{formatName(loadout.hat)}</span>
          {' · '}
          Trail: <span className="text-emerald-300 font-semibold">{formatName(loadout.trail)}</span>
        </div>
        <div className="text-[10.5px] text-purple-200/80 truncate">
          KO: <span className="text-[#FF2A6D] font-semibold">{formatName(loadout.elimEffect)}</span>
          {' · '}
          Grave: <span className="text-sky-300 font-semibold">{formatName(loadout.tombstone || 'classic_stone')}</span>
        </div>
      </div>
    </div>
  );
}
