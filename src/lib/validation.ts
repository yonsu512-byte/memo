import {
  AvatarTone,
  BirthCalendar,
  ExchangeCategory,
  ExchangeDirection,
  ExchangeFormValues,
  FIELD_LIMITS,
  PATTERNS,
  PersonFormValues,
  PlanKind,
} from '../types/models';

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function sanitizeDateOrEmpty(val: string): string {
  const trimmed = val.trim();
  return PATTERNS.dateOrEmpty.test(trimmed) ? trimmed : '';
}

export function sanitizeTags(tags: string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of tags) {
    const clean = raw.trim().slice(0, FIELD_LIMITS.characterTagMaxLength);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= FIELD_LIMITS.characterTagsMaxCount) break;
  }
  return result;
}

export function validateAndSanitizePerson(values: PersonFormValues): {
  data: PersonFormValues | null;
  error: string | null;
} {
  const name = clampString(values.name, FIELD_LIMITS.nameMax);
  if (name.length < FIELD_LIMITS.nameMin) {
    return { data: null, error: '이름을 입력해 주세요.' };
  }

  const birthDate = sanitizeDateOrEmpty(values.birthDate);
  if (values.birthDate.trim() && !birthDate) {
    return { data: null, error: '생년월일 형식이 올바르지 않습니다.' };
  }

  const metDate = sanitizeDateOrEmpty(values.metDate);
  if (values.metDate.trim() && !metDate) {
    return { data: null, error: '만난 날 형식이 올바르지 않습니다.' };
  }

  const lastContactDate = sanitizeDateOrEmpty(values.lastContactDate);
  if (values.lastContactDate.trim() && !lastContactDate) {
    return { data: null, error: '최근 연락일 형식이 올바르지 않습니다.' };
  }

  const birthCalendar: BirthCalendar = values.birthCalendar === 'lunar' ? 'lunar' : 'solar';
  const validTones: AvatarTone[] = ['slate', 'indigo', 'emerald', 'amber', 'rose', 'stone'];
  const avatarTone: AvatarTone = validTones.includes(values.avatarTone) ? values.avatarTone : 'slate';

  return {
    data: {
      name,
      phone: clampString(values.phone, FIELD_LIMITS.phoneMax),
      address: clampString(values.address, FIELD_LIMITS.addressMax),
      birthDate,
      birthCalendar,
      relationship: clampString(values.relationship, FIELD_LIMITS.relationshipMax),
      metDate,
      metContext: clampString(values.metContext, FIELD_LIMITS.metContextMax),
      specialMemories: clampString(values.specialMemories, FIELD_LIMITS.specialMemoriesMax),
      personality: clampString(values.personality, FIELD_LIMITS.personalityMax),
      characterTags: sanitizeTags(values.characterTags),
      improvements: clampString(values.improvements, FIELD_LIMITS.improvementsMax),
      togetherPlans: clampString(values.togetherPlans, FIELD_LIMITS.togetherPlansMax),
      isFavorite: Boolean(values.isFavorite),
      lastContactDate,
      avatarTone,
    },
    error: null,
  };
}

export function validateAndSanitizeExchange(values: ExchangeFormValues): {
  data: ExchangeFormValues | null;
  error: string | null;
} {
  const title = clampString(values.title, FIELD_LIMITS.exchangeTitleMax);
  if (title.length < FIELD_LIMITS.exchangeTitleMin) {
    return { data: null, error: '내역 제목을 입력해 주세요.' };
  }

  const date = values.date.trim();
  if (!PATTERNS.dateRequired.test(date)) {
    return { data: null, error: '날짜를 선택해 주세요.' };
  }

  const validDirections: ExchangeDirection[] = ['given', 'received', 'shared'];
  const direction: ExchangeDirection = validDirections.includes(values.direction)
    ? values.direction
    : 'shared';

  const validCategories: ExchangeCategory[] = [
    'gift',
    'meal',
    'help',
    'conversation',
    'money',
    'event',
    'other',
  ];
  const category: ExchangeCategory = validCategories.includes(values.category)
    ? values.category
    : 'other';

  return {
    data: {
      direction,
      category,
      date,
      title,
      detail: clampString(values.detail, FIELD_LIMITS.exchangeDetailMax),
    },
    error: null,
  };
}

export function validateAndSanitizePlan(
  kind: PlanKind,
  content: string,
  targetDate: string
): {
  data: { kind: PlanKind; content: string; targetDate: string } | null;
  error: string | null;
} {
  const cleanContent = clampString(content, FIELD_LIMITS.planContentMax);
  if (cleanContent.length < FIELD_LIMITS.planContentMin) {
    return { data: null, error: '내용을 입력해 주세요.' };
  }

  const cleanDate = sanitizeDateOrEmpty(targetDate);
  if (targetDate.trim() && !cleanDate) {
    return { data: null, error: '목표일 형식이 올바르지 않습니다.' };
  }

  return {
    data: {
      kind: kind === 'improve' ? 'improve' : 'together',
      content: cleanContent,
      targetDate: cleanDate,
    },
    error: null,
  };
}
