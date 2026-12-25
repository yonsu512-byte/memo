import { Timestamp } from 'firebase/firestore';

export type BirthCalendar = 'solar' | 'lunar';
export type AvatarTone = 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'stone';
export type ExchangeDirection = 'given' | 'received' | 'shared';
export type ExchangeCategory =
  | 'gift'
  | 'meal'
  | 'help'
  | 'conversation'
  | 'money'
  | 'event'
  | 'other';
export type PlanKind = 'together' | 'improve';

// Verbatim constraints synced from firebase-blueprint.json
export const FIELD_LIMITS = {
  idMaxLength: 128,
  displayNameMax: 100,
  emailMax: 254,
  photoURLMax: 1000,
  nameMin: 1,
  nameMax: 80,
  phoneMax: 40,
  addressMax: 240,
  relationshipMax: 40,
  metContextMax: 500,
  specialMemoriesMax: 2000,
  personalityMax: 2000,
  characterTagsMaxCount: 10,
  characterTagMaxLength: 24,
  improvementsMax: 2000,
  togetherPlansMax: 2000,
  exchangeTitleMin: 1,
  exchangeTitleMax: 120,
  exchangeDetailMax: 2000,
  planContentMin: 1,
  planContentMax: 300,
} as const;

export const PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  dateOrEmpty: /^(|\d{4}-\d{2}-\d{2})$/,
  dateRequired: /^\d{4}-\d{2}-\d{2}$/,
} as const;

export interface PersonRecord {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  address: string;
  birthDate: string;
  birthCalendar: BirthCalendar;
  relationship: string;
  metDate: string;
  metContext: string;
  specialMemories: string;
  personality: string;
  characterTags: string[];
  improvements: string;
  togetherPlans: string;
  isFavorite: boolean;
  lastContactDate: string;
  avatarTone: AvatarTone;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PersonFormValues {
  name: string;
  phone: string;
  address: string;
  birthDate: string;
  birthCalendar: BirthCalendar;
  relationship: string;
  metDate: string;
  metContext: string;
  specialMemories: string;
  personality: string;
  characterTags: string[];
  improvements: string;
  togetherPlans: string;
  isFavorite: boolean;
  lastContactDate: string;
  avatarTone: AvatarTone;
}

export interface ExchangeRecord {
  id: string;
  ownerId: string;
  personId: string;
  direction: ExchangeDirection;
  category: ExchangeCategory;
  date: string;
  title: string;
  detail: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ExchangeFormValues {
  direction: ExchangeDirection;
  category: ExchangeCategory;
  date: string;
  title: string;
  detail: string;
}

export interface PlanItemRecord {
  id: string;
  ownerId: string;
  personId: string;
  kind: PlanKind;
  content: string;
  targetDate: string;
  completed: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const RELATIONSHIP_OPTIONS = [
  '가족',
  '연인·배우자',
  '친구',
  '직장·동료',
  '멘토·선배',
  '지인',
  '기타',
] as const;

export const DIRECTION_LABELS: Record<ExchangeDirection, string> = {
  given: '준 것',
  received: '받은 것',
  shared: '함께한 것',
};

export const CATEGORY_LABELS: Record<ExchangeCategory, string> = {
  gift: '선물',
  meal: '식사·차',
  help: '도움·부탁',
  conversation: '대화·조언',
  money: '경조사·금전',
  event: '만남·일정',
  other: '기타',
};

export const AVATAR_TONES: Record<
  AvatarTone,
  { label: string; bg: string; text: string; swatch: string }
> = {
  slate: {
    label: '슬레이트',
    bg: 'bg-[#E8EDF3]',
    text: 'text-[#1E293B]',
    swatch: 'bg-[#475569]',
  },
  indigo: {
    label: '인디고',
    bg: 'bg-[#E6EAF6]',
    text: 'text-[#283B74]',
    swatch: 'bg-[#3B529E]',
  },
  emerald: {
    label: '세이지',
    bg: 'bg-[#E4EFEA]',
    text: 'text-[#1F4E3D]',
    swatch: 'bg-[#2F6F58]',
  },
  amber: {
    label: '샌드',
    bg: 'bg-[#F3ECE1]',
    text: 'text-[#6A4A1F]',
    swatch: 'bg-[#A17436]',
  },
  rose: {
    label: '모브',
    bg: 'bg-[#F3E7EA]',
    text: 'text-[#6E3040]',
    swatch: 'bg-[#9E4F63]',
  },
  stone: {
    label: '스톤',
    bg: 'bg-[#EAEAE8]',
    text: 'text-[#3F3F3D]',
    swatch: 'bg-[#6B6B67]',
  },
};

export const AVATAR_TONE_KEYS: AvatarTone[] = [
  'slate',
  'indigo',
  'emerald',
  'amber',
  'rose',
  'stone',
];
