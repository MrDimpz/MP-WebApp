export type WedgeType = 'cash' | 'bankrupt' | 'lose_turn' | 'free_spin';

export interface WheelWedge {
  id: number;
  label: string;
  type: WedgeType;
  value: number;
  bgColor: string;
  accentColor?: string;
  textColor: string;
  isTopValue?: boolean;
}

/**
 * 24-wedge studio game show wheel (£100–£1,000 + £2,500 top wedge,
 * 2× BANKRUPT, 1× LOSE A TURN, 1× FREE SPIN) in The Missing Piece royal jewel palette.
 */
export const WHEEL_WEDGES: WheelWedge[] = [
  {
    id: 0,
    label: '£2,500',
    type: 'cash',
    value: 2500,
    bgColor: '#F6C915',
    accentColor: '#FFF3B0',
    textColor: '#1D0830',
    isTopValue: true,
  },
  {
    id: 1,
    label: '£300',
    type: 'cash',
    value: 300,
    bgColor: '#DC2626',
    textColor: '#FFFFFF',
  },
  {
    id: 2,
    label: '£500',
    type: 'cash',
    value: 500,
    bgColor: '#6D28D9',
    textColor: '#FFFFFF',
  },
  {
    id: 3,
    label: 'BANKRUPT',
    type: 'bankrupt',
    value: 0,
    bgColor: '#140320',
    textColor: '#FAF7FF',
  },
  {
    id: 4,
    label: '£400',
    type: 'cash',
    value: 400,
    bgColor: '#059669',
    textColor: '#FFFFFF',
  },
  {
    id: 5,
    label: '£650',
    type: 'cash',
    value: 650,
    bgColor: '#9333EA',
    textColor: '#FFFFFF',
  },
  {
    id: 6,
    label: '£200',
    type: 'cash',
    value: 200,
    bgColor: '#EA580C',
    textColor: '#FFFFFF',
  },
  {
    id: 7,
    label: '£800',
    type: 'cash',
    value: 800,
    bgColor: '#DB2777',
    textColor: '#FFFFFF',
  },
  {
    id: 8,
    label: 'LOSE A TURN',
    type: 'lose_turn',
    value: 0,
    bgColor: '#FAF7FF',
    textColor: '#1D0830',
  },
  {
    id: 9,
    label: '£350',
    type: 'cash',
    value: 350,
    bgColor: '#0D9488',
    textColor: '#FFFFFF',
  },
  {
    id: 10,
    label: '£500',
    type: 'cash',
    value: 500,
    bgColor: '#D97706',
    textColor: '#FFFFFF',
  },
  {
    id: 11,
    label: '£900',
    type: 'cash',
    value: 900,
    bgColor: '#4F46E5',
    textColor: '#FFFFFF',
  },
  {
    id: 12,
    label: '£150',
    type: 'cash',
    value: 150,
    bgColor: '#E11D48',
    textColor: '#FFFFFF',
  },
  {
    id: 13,
    label: '£700',
    type: 'cash',
    value: 700,
    bgColor: '#16A34A',
    textColor: '#FFFFFF',
  },
  {
    id: 14,
    label: 'FREE SPIN',
    type: 'free_spin',
    value: 0,
    bgColor: '#10B981',
    accentColor: '#A7F3D0',
    textColor: '#072219',
  },
  {
    id: 15,
    label: '£250',
    type: 'cash',
    value: 250,
    bgColor: '#0284C7',
    textColor: '#FFFFFF',
  },
  {
    id: 16,
    label: '£1,000',
    type: 'cash',
    value: 1000,
    bgColor: '#7E22CE',
    accentColor: '#E9D5FF',
    textColor: '#FFFFFF',
  },
  {
    id: 17,
    label: '£450',
    type: 'cash',
    value: 450,
    bgColor: '#CA8A04',
    textColor: '#1D0830',
  },
  {
    id: 18,
    label: 'BANKRUPT',
    type: 'bankrupt',
    value: 0,
    bgColor: '#140320',
    textColor: '#FAF7FF',
  },
  {
    id: 19,
    label: '£600',
    type: 'cash',
    value: 600,
    bgColor: '#BE123C',
    textColor: '#FFFFFF',
  },
  {
    id: 20,
    label: '£100',
    type: 'cash',
    value: 100,
    bgColor: '#2563EB',
    textColor: '#FFFFFF',
  },
  {
    id: 21,
    label: '£750',
    type: 'cash',
    value: 750,
    bgColor: '#0F766E',
    textColor: '#FFFFFF',
  },
  {
    id: 22,
    label: '£300',
    type: 'cash',
    value: 300,
    bgColor: '#C026D3',
    textColor: '#FFFFFF',
  },
  {
    id: 23,
    label: '£550',
    type: 'cash',
    value: 550,
    bgColor: '#C2410C',
    textColor: '#FFFFFF',
  },
];

export const VOWEL_COST = 250;
export const SOLO_MAX_LIVES = 5;
