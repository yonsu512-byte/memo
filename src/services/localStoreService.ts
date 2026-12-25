import { getTodayISO } from '../lib/dates';
import {
  validateAndSanitizeExchange,
  validateAndSanitizePerson,
  validateAndSanitizePlan,
} from '../lib/validation';
import {
  ExchangeFormValues,
  ExchangeRecord,
  FIELD_LIMITS,
  PersonFormValues,
  PersonRecord,
  PlanItemRecord,
  PlanKind,
} from '../types/models';

const STORAGE_KEY = 'inyeon_note_local_v1';
const LOCAL_OWNER_ID = 'local';

export interface LocalStoreData {
  people: PersonRecord[];
  exchanges: Record<string, ExchangeRecord[]>;
  plans: Record<string, PlanItemRecord[]>;
}

const EMPTY_STORE: LocalStoreData = {
  people: [],
  exchanges: {},
  plans: {},
};

const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`;
}

export function loadLocalStore(): LocalStoreData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { people: [], exchanges: {}, plans: {} };
    const parsed = JSON.parse(raw) as Partial<LocalStoreData>;
    return {
      people: Array.isArray(parsed.people) ? parsed.people : [],
      exchanges: parsed.exchanges && typeof parsed.exchanges === 'object' ? parsed.exchanges : {},
      plans: parsed.plans && typeof parsed.plans === 'object' ? parsed.plans : {},
    };
  } catch {
    return { ...EMPTY_STORE, people: [], exchanges: {}, plans: {} };
  }
}

function saveLocalStore(data: LocalStoreData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    notifyListeners();
  } catch {
    throw new Error('브라우저 저장 공간에 기록을 저장하지 못했습니다.');
  }
}

export function hasLocalData(): boolean {
  const data = loadLocalStore();
  return data.people.length > 0;
}

export function clearLocalStore(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    notifyListeners();
  } catch {
    // ignore storage removal errors
  }
}

function sortPeople(items: PersonRecord[]): PersonRecord[] {
  return [...items].sort((a, b) => {
    if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
    return a.name.localeCompare(b.name, 'ko-KR');
  });
}

function sortExchanges(items: ExchangeRecord[]): ExchangeRecord[] {
  return [...items].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.id.localeCompare(a.id);
  });
}

function sortPlans(items: PlanItemRecord[]): PlanItemRecord[] {
  return [...items].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
    if (a.targetDate) return -1;
    if (b.targetDate) return 1;
    return b.id.localeCompare(a.id);
  });
}

export function subscribeLocalPeople(onData: (people: PersonRecord[]) => void): () => void {
  const emit = () => {
    const store = loadLocalStore();
    onData(sortPeople(store.people));
  };
  emit();
  listeners.add(emit);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(emit);
    window.removeEventListener('storage', onStorage);
  };
}

export async function createLocalPerson(rawValues: PersonFormValues): Promise<string> {
  const { data, error } = validateAndSanitizePerson(rawValues);
  if (error || !data) throw new Error(error || '입력 내용을 확인해 주세요.');

  const store = loadLocalStore();
  const id = generateId('p');
  const record: PersonRecord = {
    id,
    ownerId: LOCAL_OWNER_ID,
    ...data,
    createdAt: null,
    updatedAt: null,
  };
  store.people.push(record);
  saveLocalStore(store);
  return id;
}

export async function updateLocalPerson(
  personId: string,
  rawValues: PersonFormValues
): Promise<void> {
  const { data, error } = validateAndSanitizePerson(rawValues);
  if (error || !data) throw new Error(error || '입력 내용을 확인해 주세요.');

  const store = loadLocalStore();
  const idx = store.people.findIndex((p) => p.id === personId);
  if (idx === -1) return;
  store.people[idx] = {
    ...store.people[idx],
    ...data,
  };
  saveLocalStore(store);
}

export async function toggleLocalPersonFavorite(
  personId: string,
  isFavorite: boolean
): Promise<void> {
  const store = loadLocalStore();
  const idx = store.people.findIndex((p) => p.id === personId);
  if (idx === -1) return;
  store.people[idx] = { ...store.people[idx], isFavorite };
  saveLocalStore(store);
}

export async function updateLocalPersonMemos(
  personId: string,
  improvements: string,
  togetherPlans: string
): Promise<void> {
  const store = loadLocalStore();
  const idx = store.people.findIndex((p) => p.id === personId);
  if (idx === -1) return;
  store.people[idx] = {
    ...store.people[idx],
    improvements: improvements.trim().slice(0, FIELD_LIMITS.improvementsMax),
    togetherPlans: togetherPlans.trim().slice(0, FIELD_LIMITS.togetherPlansMax),
  };
  saveLocalStore(store);
}

export async function deleteLocalPerson(personId: string): Promise<void> {
  const store = loadLocalStore();
  store.people = store.people.filter((p) => p.id !== personId);
  delete store.exchanges[personId];
  delete store.plans[personId];
  saveLocalStore(store);
}

export function subscribeLocalExchanges(
  personId: string,
  onData: (items: ExchangeRecord[]) => void
): () => void {
  const emit = () => {
    const store = loadLocalStore();
    onData(sortExchanges(store.exchanges[personId] || []));
  };
  emit();
  listeners.add(emit);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(emit);
    window.removeEventListener('storage', onStorage);
  };
}

export async function createLocalExchange(
  personId: string,
  rawValues: ExchangeFormValues,
  currentLastContactDate: string
): Promise<string> {
  const { data, error } = validateAndSanitizeExchange(rawValues);
  if (error || !data) throw new Error(error || '내역 입력 값을 확인해 주세요.');

  const store = loadLocalStore();
  const id = generateId('ex');
  const record: ExchangeRecord = {
    id,
    ownerId: LOCAL_OWNER_ID,
    personId,
    ...data,
    createdAt: null,
    updatedAt: null,
  };
  const current = store.exchanges[personId] || [];
  store.exchanges[personId] = [...current, record];

  if (!currentLastContactDate || data.date >= currentLastContactDate) {
    const idx = store.people.findIndex((p) => p.id === personId);
    if (idx !== -1) {
      store.people[idx] = { ...store.people[idx], lastContactDate: data.date };
    }
  }
  saveLocalStore(store);
  return id;
}

export async function updateLocalExchange(
  personId: string,
  exchangeId: string,
  rawValues: ExchangeFormValues
): Promise<void> {
  const { data, error } = validateAndSanitizeExchange(rawValues);
  if (error || !data) throw new Error(error || '내역 입력 값을 확인해 주세요.');

  const store = loadLocalStore();
  const list = store.exchanges[personId] || [];
  const idx = list.findIndex((item) => item.id === exchangeId);
  if (idx === -1) return;
  list[idx] = { ...list[idx], ...data };
  store.exchanges[personId] = list;
  saveLocalStore(store);
}

export async function deleteLocalExchange(
  personId: string,
  exchangeId: string
): Promise<void> {
  const store = loadLocalStore();
  const list = store.exchanges[personId] || [];
  store.exchanges[personId] = list.filter((item) => item.id !== exchangeId);
  saveLocalStore(store);
}

export function subscribeLocalPlans(
  personId: string,
  onData: (items: PlanItemRecord[]) => void
): () => void {
  const emit = () => {
    const store = loadLocalStore();
    onData(sortPlans(store.plans[personId] || []));
  };
  emit();
  listeners.add(emit);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(emit);
    window.removeEventListener('storage', onStorage);
  };
}

export async function createLocalPlanItem(
  personId: string,
  kind: PlanKind,
  content: string,
  targetDate: string
): Promise<string> {
  const { data, error } = validateAndSanitizePlan(kind, content, targetDate);
  if (error || !data) throw new Error(error || '내용을 입력해 주세요.');

  const store = loadLocalStore();
  const id = generateId('pl');
  const record: PlanItemRecord = {
    id,
    ownerId: LOCAL_OWNER_ID,
    personId,
    kind: data.kind,
    content: data.content,
    targetDate: data.targetDate,
    completed: false,
    createdAt: null,
    updatedAt: null,
  };
  const current = store.plans[personId] || [];
  store.plans[personId] = [...current, record];
  saveLocalStore(store);
  return id;
}

export async function toggleLocalPlanItem(
  personId: string,
  planId: string,
  completed: boolean
): Promise<void> {
  const store = loadLocalStore();
  const list = store.plans[personId] || [];
  const idx = list.findIndex((item) => item.id === planId);
  if (idx === -1) return;
  list[idx] = { ...list[idx], completed };
  store.plans[personId] = list;
  saveLocalStore(store);
}

export async function deleteLocalPlanItem(
  personId: string,
  planId: string
): Promise<void> {
  const store = loadLocalStore();
  const list = store.plans[personId] || [];
  store.plans[personId] = list.filter((item) => item.id !== planId);
  saveLocalStore(store);
}

export async function seedLocalSamplePeople(): Promise<string> {
  const store = loadLocalStore();
  const today = getTodayISO();
  const p1Id = generateId('p');
  const p2Id = generateId('p');
  const p3Id = generateId('p');

  store.people.push(
    {
      id: p1Id,
      ownerId: LOCAL_OWNER_ID,
      name: '김서연',
      phone: '010-4821-3910',
      address: '서울시 마포구 연남로 3길',
      birthDate: '1993-01-14',
      birthCalendar: 'solar',
      relationship: '친구',
      metDate: '2018-04-12',
      metContext: '성수동 북토크 모임에서 같은 테이블에 앉아 책 이야기를 나누며 알게 됨.',
      specialMemories:
        '드립 커피 중 산미 적은 에티오피아보다 고소한 브라질 원두를 선호함. 갑각류 알레르기가 있어 식당 예약 시 미리 확인 필요.',
      personality:
        '차분하고 경청을 잘하는 편. 겉으로는 조용하지만 가까운 사람에게는 유머 감각이 뛰어나고 약속 시간을 10분 일찍 지키는 성실한 스타일.',
      characterTags: ['경청형', '시간엄수', '차분함', '독서광'],
      improvements: '바쁜 시기에도 단답형으로만 답장하지 말고 안부를 한 줄 더 덧붙여 보내기.',
      togetherPlans: '봄이 오면 경의선 숲길 산책 후 조용한 찻집 들르기.',
      isFavorite: true,
      lastContactDate: today,
      avatarTone: 'emerald',
      createdAt: null,
      updatedAt: null,
    },
    {
      id: p2Id,
      ownerId: LOCAL_OWNER_ID,
      name: '박준호',
      phone: '010-7304-8821',
      address: '경기도 성남시 분당구 판교역로',
      birthDate: '1989-08-27',
      birthCalendar: 'solar',
      relationship: '직장·동료',
      metDate: '2022-09-01',
      metContext: '신규 제품 디자인 시스템 개편 프로젝트 협업 파트너로 처음 만남.',
      specialMemories:
        '말보다 정리된 문서와 요점을 먼저 보는 것을 좋아함. 등산과 흑백 필름 사진 촬영이 취미.',
      personality:
        '결단력이 있고 문제의 본질을 빠르게 짚어냄. 직설적으로 들릴 때도 있으나 실제로는 팀원을 세심히 챙기는 책임감 강한 리더형.',
      characterTags: ['논리적', '책임감', '실용주의', '필름사진'],
      improvements: '회의 전 핵심 결론 3줄을 미리 정리해서 공유하는 습관 유지하기.',
      togetherPlans: '하반기 주말에 북한산 둘레길 함께 걷고 국밥 먹기.',
      isFavorite: false,
      lastContactDate: '2026-11-18',
      avatarTone: 'slate',
      createdAt: null,
      updatedAt: null,
    },
    {
      id: p3Id,
      ownerId: LOCAL_OWNER_ID,
      name: '이미경',
      phone: '010-2190-6452',
      address: '부산시 수영구 광안해변로',
      birthDate: '1965-02-03',
      birthCalendar: 'lunar',
      relationship: '가족',
      metDate: '',
      metContext: '어머니',
      specialMemories:
        '아침에 따뜻한 보리차 드시는 것을 좋아하시고, 무릎 관절 때문에 계단이 많은 곳은 피해야 함. 국화보다 튤립과 프리지아를 좋아하심.',
      personality:
        '손이 크고 정이 많으심. 힘든 일이 있어도 먼저 말하지 않으셔서 표정과 말투를 세심하게 살필 필요가 있음.',
      characterTags: ['다정함', '부지런함', '배려심'],
      improvements: '주 1회 이상 급한 용무가 없어도 먼저 전화 드려 목소리 듣기.',
      togetherPlans: '날씨 따뜻해지면 남해로 1박 2일 조용한 가족 여행 다녀오기.',
      isFavorite: true,
      lastContactDate: '2026-12-20',
      avatarTone: 'amber',
      createdAt: null,
      updatedAt: null,
    }
  );

  store.exchanges[p1Id] = [
    {
      id: generateId('ex'),
      ownerId: LOCAL_OWNER_ID,
      personId: p1Id,
      direction: 'received',
      category: 'gift',
      date: '2026-12-08',
      title: '핸드드립 원두 세트 선물 받음',
      detail: '생일 미리 축하한다며 직접 고른 브라질 산토스 원두 200g과 짧은 손편지를 건네줌.',
    },
    {
      id: generateId('ex'),
      ownerId: LOCAL_OWNER_ID,
      personId: p1Id,
      direction: 'given',
      category: 'meal',
      date: today,
      title: '연남동 저녁 식사 대접',
      detail: '해산물 없는 파스타 집에서 식사하며 내년 이직 고민에 대한 이야기를 오래 나눔.',
    },
  ];
  store.exchanges[p2Id] = [
    {
      id: generateId('ex'),
      ownerId: LOCAL_OWNER_ID,
      personId: p2Id,
      direction: 'received',
      category: 'help',
      date: '2026-11-18',
      title: '발표 자료 피드백 및 리허설 도움',
      detail: '임원 보고 전 밤늦게까지 스토리라인을 다듬어 주고 질의응답 예상 질문을 정리해 줌.',
    },
  ];
  store.exchanges[p3Id] = [
    {
      id: generateId('ex'),
      ownerId: LOCAL_OWNER_ID,
      personId: p3Id,
      direction: 'given',
      category: 'gift',
      date: '2026-12-20',
      title: '겨울 캐시미어 목도리 전달',
      detail: '쌀쌀한 해안 산책하실 때 따뜻하게 두르실 수 있도록 연회색 목도리를 사드림.',
    },
  ];

  store.plans[p1Id] = [
    {
      id: generateId('pl'),
      ownerId: LOCAL_OWNER_ID,
      personId: p1Id,
      kind: 'together',
      content: '새해 첫 주 서촌 독립서점 투어 및 전시 관람',
      targetDate: '2027-01-10',
      completed: false,
    },
    {
      id: generateId('pl'),
      ownerId: LOCAL_OWNER_ID,
      personId: p1Id,
      kind: 'improve',
      content: '상대방의 고민을 들을 때 성급히 해결책부터 제시하지 않기',
      targetDate: '',
      completed: false,
    },
  ];
  store.plans[p3Id] = [
    {
      id: generateId('pl'),
      ownerId: LOCAL_OWNER_ID,
      personId: p3Id,
      kind: 'improve',
      content: '매주 일요일 저녁 10분 안부 전화하기',
      targetDate: '',
      completed: false,
    },
  ];

  saveLocalStore(store);
  return p1Id;
}
