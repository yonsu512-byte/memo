import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AVATAR_TONES,
  CATEGORY_LABELS,
  DIRECTION_LABELS,
  ExchangeCategory,
  ExchangeDirection,
  ExchangeFormValues,
  ExchangeRecord,
  FIELD_LIMITS,
  PersonRecord,
  PlanItemRecord,
  PlanKind,
} from '../types/models';
import {
  formatAgeFromBirth,
  formatDDay,
  formatKoreanDate,
  formatMetDuration,
  formatShortDate,
  getInitials,
  getNextAnnualDDay,
} from '../lib/dates';
import {
  createExchange,
  createPlanItem,
  deleteExchange,
  deletePlanItem,
  subscribeExchanges,
  subscribePlans,
  togglePlanItem,
  updateExchange,
  updatePersonMemos,
} from '../services/firestoreService';
import {
  createLocalExchange,
  createLocalPlanItem,
  deleteLocalExchange,
  deleteLocalPlanItem,
  subscribeLocalExchanges,
  subscribeLocalPlans,
  toggleLocalPlanItem,
  updateLocalExchange,
  updateLocalPersonMemos,
} from '../services/localStoreService';
import { ExchangeFormModal } from './ExchangeFormModal';
import { ConfirmModal } from './ConfirmModal';

export type DetailTab = 'profile' | 'exchanges' | 'plans';

interface PersonDetailViewProps {
  userId: string | null;
  person: PersonRecord;
  activeTab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  onNotify: (message: string) => void;
}

const DIRECTION_TEXT_STYLE: Record<ExchangeDirection, string> = {
  given: 'text-[#1E293B] font-semibold',
  received: 'text-[#1F4E3D] font-semibold',
  shared: 'text-[#283B74] font-semibold',
};

export function PersonDetailView({
  userId,
  person,
  activeTab,
  onTabChange,
  onBack,
  onEdit,
  onDelete,
  onToggleFavorite,
  onNotify,
}: PersonDetailViewProps) {
  const [exchanges, setExchanges] = useState<ExchangeRecord[]>([]);
  const [exchangesLoading, setExchangesLoading] = useState(true);
  const [plans, setPlans] = useState<PlanItemRecord[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [subError, setSubError] = useState<string | null>(null);

  // Exchange filters & modals
  const [dirFilter, setDirFilter] = useState<'all' | ExchangeDirection>('all');
  const [catFilter, setCatFilter] = useState<'all' | ExchangeCategory>('all');
  const [exchangeModalOpen, setExchangeModalOpen] = useState(false);
  const [editingExchange, setEditingExchange] = useState<ExchangeRecord | null>(null);
  const [deletingExchange, setDeletingExchange] = useState<ExchangeRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  // Plan quick-add drafts
  const [improveDraft, setImproveDraft] = useState('');
  const [improveDate, setImproveDate] = useState('');
  const [togetherDraft, setTogetherDraft] = useState('');
  const [togetherDate, setTogetherDate] = useState('');
  const [addingKind, setAddingKind] = useState<PlanKind | null>(null);

  // Freeform memos editor
  const [memoImprovements, setMemoImprovements] = useState(person.improvements);
  const [memoTogether, setMemoTogether] = useState(person.togetherPlans);
  const [memoSaving, setMemoSaving] = useState(false);

  useEffect(() => {
    setMemoImprovements(person.improvements);
    setMemoTogether(person.togetherPlans);
  }, [person.id, person.improvements, person.togetherPlans]);

  useEffect(() => {
    setExchangesLoading(true);
    setPlansLoading(true);
    setSubError(null);

    if (!userId) {
      const unsubEx = subscribeLocalExchanges(person.id, (items) => {
        setExchanges(items);
        setExchangesLoading(false);
      });
      const unsubPl = subscribeLocalPlans(person.id, (items) => {
        setPlans(items);
        setPlansLoading(false);
      });
      return () => {
        unsubEx();
        unsubPl();
      };
    }

    const unsubEx = subscribeExchanges(
      userId,
      person.id,
      (items) => {
        setExchanges(items);
        setExchangesLoading(false);
      },
      () => {
        setSubError('주고받은 내역을 불러오지 못했습니다.');
        setExchangesLoading(false);
      }
    );

    const unsubPl = subscribePlans(
      userId,
      person.id,
      (items) => {
        setPlans(items);
        setPlansLoading(false);
      },
      () => {
        setSubError('개선·계획 항목을 불러오지 못했습니다.');
        setPlansLoading(false);
      }
    );

    return () => {
      unsubEx();
      unsubPl();
    };
  }, [userId, person.id]);

  const birthDDay = useMemo(
    () => (person.birthDate && person.birthCalendar === 'solar' ? getNextAnnualDDay(person.birthDate) : null),
    [person.birthDate, person.birthCalendar]
  );
  const age = useMemo(
    () => (person.birthDate && person.birthCalendar === 'solar' ? formatAgeFromBirth(person.birthDate) : null),
    [person.birthDate, person.birthCalendar]
  );
  const metDuration = useMemo(() => formatMetDuration(person.metDate), [person.metDate]);
  const metDDay = useMemo(() => getNextAnnualDDay(person.metDate), [person.metDate]);

  const filteredExchanges = useMemo(() => {
    return exchanges.filter((ex) => {
      if (dirFilter !== 'all' && ex.direction !== dirFilter) return false;
      if (catFilter !== 'all' && ex.category !== catFilter) return false;
      return true;
    });
  }, [exchanges, dirFilter, catFilter]);

  const exchangeCounts = useMemo(() => {
    const counts = { all: exchanges.length, given: 0, received: 0, shared: 0 };
    for (const ex of exchanges) {
      counts[ex.direction] += 1;
    }
    return counts;
  }, [exchanges]);

  const improveItems = useMemo(() => plans.filter((p) => p.kind === 'improve'), [plans]);
  const togetherItems = useMemo(() => plans.filter((p) => p.kind === 'together'), [plans]);

  const memosDirty =
    memoImprovements !== person.improvements || memoTogether !== person.togetherPlans;

  const tone = AVATAR_TONES[person.avatarTone] || AVATAR_TONES.slate;

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onNotify(`${label}가 복사되었습니다.`);
    } catch {
      onNotify('복사를 지원하지 않는 환경입니다.');
    }
  };

  const handleExchangeSubmit = async (values: ExchangeFormValues) => {
    if (editingExchange) {
      if (userId) {
        await updateExchange(userId, person.id, editingExchange.id, values);
      } else {
        await updateLocalExchange(person.id, editingExchange.id, values);
      }
      onNotify('내역이 수정되었습니다.');
    } else {
      if (userId) {
        await createExchange(userId, person.id, values, person.lastContactDate);
      } else {
        await createLocalExchange(person.id, values, person.lastContactDate);
      }
      onNotify('내역이 기록되었습니다.');
    }
  };

  const handleDeleteExchangeConfirm = async () => {
    if (!deletingExchange) return;
    setDeletingBusy(true);
    try {
      if (userId) {
        await deleteExchange(userId, person.id, deletingExchange.id);
      } else {
        await deleteLocalExchange(person.id, deletingExchange.id);
      }
      setDeletingExchange(null);
      onNotify('내역이 삭제되었습니다.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleAddPlan = async (e: FormEvent, kind: PlanKind) => {
    e.preventDefault();
    const content = kind === 'improve' ? improveDraft : togetherDraft;
    const targetDate = kind === 'improve' ? improveDate : togetherDate;
    if (!content.trim()) return;

    setAddingKind(kind);
    try {
      if (userId) {
        await createPlanItem(userId, person.id, kind, content, targetDate);
      } else {
        await createLocalPlanItem(person.id, kind, content, targetDate);
      }
      if (kind === 'improve') {
        setImproveDraft('');
        setImproveDate('');
      } else {
        setTogetherDraft('');
        setTogetherDate('');
      }
      onNotify('항목이 추가되었습니다.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : '항목을 추가하지 못했습니다.');
    } finally {
      setAddingKind(null);
    }
  };

  const handleTogglePlan = (item: PlanItemRecord) => {
    if (userId) {
      void togglePlanItem(userId, person.id, item.id, !item.completed);
    } else {
      void toggleLocalPlanItem(person.id, item.id, !item.completed);
    }
  };

  const handleDeletePlan = (planId: string) => {
    if (userId) {
      void deletePlanItem(userId, person.id, planId);
    } else {
      void deleteLocalPlanItem(person.id, planId);
    }
  };

  const handleSaveMemos = async () => {
    setMemoSaving(true);
    try {
      if (userId) {
        await updatePersonMemos(userId, person.id, memoImprovements, memoTogether);
      } else {
        await updateLocalPersonMemos(person.id, memoImprovements, memoTogether);
      }
      onNotify('메모가 저장되었습니다.');
    } catch {
      onNotify('메모를 저장하지 못했습니다.');
    } finally {
      setMemoSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Contextual Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#111827] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          인물 목록
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleFavorite}
            aria-label={person.isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              person.isFavorite
                ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#111827]'
                : 'border-[#E5E7EB] bg-white text-[#64748B] hover:text-[#111827]'
            }`}
          >
            <Star
              className={`w-3.5 h-3.5 ${person.isFavorite ? 'fill-[#B45309] text-[#B45309]' : ''}`}
            />
            {person.isFavorite ? '즐겨찾기됨' : '즐겨찾기'}
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E293B] bg-white border border-[#D1D5DB] rounded-md hover:bg-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            <Pencil className="w-3.5 h-3.5" />
            정보 수정
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] bg-white border border-[#E5E7EB] rounded-md hover:bg-[#FEF2F2] hover:border-[#FECACA] transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            삭제
          </button>
        </div>
      </div>

      {/* Person Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className={`w-14 h-14 rounded-lg flex items-center justify-center text-base font-bold shrink-0 ${tone.bg} ${tone.text}`}
          >
            {getInitials(person.name)}
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-[#111827] truncate">
              {person.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B] tabular-nums">
              {person.relationship && <span>{person.relationship}</span>}
              {age !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>만 {age}세</span>
                </>
              )}
              {metDuration && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{metDuration}</span>
                </>
              )}
              {birthDDay && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className={birthDDay.daysLeft <= 30 ? 'text-[#B45309] font-medium' : ''}>
                    생일 {formatDDay(birthDDay.daysLeft)}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingExchange(null);
            setExchangeModalOpen(true);
          }}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          주고받은 내역 기록
        </button>
      </header>

      {/* Section Underline Tabs */}
      <nav
        className="flex items-center gap-6 border-b border-[#E5E7EB] overflow-x-auto"
        aria-label="인물 상세 메뉴"
      >
        <button
          type="button"
          onClick={() => onTabChange('profile')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            activeTab === 'profile'
              ? 'border-[#1E293B] text-[#111827]'
              : 'border-transparent text-[#64748B] hover:text-[#111827]'
          }`}
        >
          기본 정보 · 기억
        </button>
        <button
          type="button"
          onClick={() => onTabChange('exchanges')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
            activeTab === 'exchanges'
              ? 'border-[#1E293B] text-[#111827]'
              : 'border-transparent text-[#64748B] hover:text-[#111827]'
          }`}
        >
          주고받은 내역 ({exchanges.length})
        </button>
        <button
          type="button"
          onClick={() => onTabChange('plans')}
          className={`pb-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
            activeTab === 'plans'
              ? 'border-[#1E293B] text-[#111827]'
              : 'border-transparent text-[#64748B] hover:text-[#111827]'
          }`}
        >
          개선 · 함께할 것 ({plans.filter((p) => !p.completed).length})
        </button>
      </nav>

      {subError && (
        <div className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3">
          {subError}
        </div>
      )}

      {/* TAB 1: Profile & Memories */}
      {activeTab === 'profile' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-lg p-6">
            <h2 className="text-sm font-semibold text-[#111827] pb-3 border-b border-[#E5E7EB]">
              연락처 및 주요 날짜
            </h2>
            <dl className="divide-y divide-[#F1F5F9] text-sm">
              <div className="py-3.5 flex items-start justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">전화번호</dt>
                <dd className="text-right tabular-nums text-[#111827] flex items-center gap-2">
                  {person.phone ? (
                    <>
                      <span>{person.phone}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('전화번호', person.phone)}
                        aria-label="전화번호 복사"
                        className="p-1 text-[#94A3B8] hover:text-[#1E293B]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="text-[#94A3B8]">미입력</span>
                  )}
                </dd>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">주소</dt>
                <dd className="text-right text-[#111827] flex items-start justify-end gap-2">
                  {person.address ? (
                    <>
                      <span className="leading-snug">{person.address}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy('주소', person.address)}
                        aria-label="주소 복사"
                        className="p-1 text-[#94A3B8] hover:text-[#1E293B] shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="text-[#94A3B8]">미입력</span>
                  )}
                </dd>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">생년월일</dt>
                <dd className="text-right tabular-nums text-[#111827]">
                  {person.birthDate ? (
                    <div>
                      <div>
                        {formatKoreanDate(person.birthDate)}{' '}
                        <span className="text-xs text-[#64748B]">
                          ({person.birthCalendar === 'lunar' ? '음력' : '양력'})
                        </span>
                      </div>
                      {birthDDay && (
                        <div className="text-xs text-[#64748B] mt-0.5">
                          다음 생일까지 {formatDDay(birthDDay.daysLeft)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-[#94A3B8]">미입력</span>
                  )}
                </dd>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">처음 만난 날</dt>
                <dd className="text-right tabular-nums text-[#111827]">
                  {person.metDate ? (
                    <div>
                      <div>{formatKoreanDate(person.metDate)}</div>
                      {metDDay && metDDay.yearsTurning > 0 && (
                        <div className="text-xs text-[#64748B] mt-0.5">
                          {metDDay.yearsTurning}주년 {formatDDay(metDDay.daysLeft)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className="text-[#94A3B8]">미입력</span>
                  )}
                </dd>
              </div>

              <div className="py-3.5 flex items-start justify-between gap-4">
                <dt className="text-[#64748B] shrink-0">최근 연락일</dt>
                <dd className="text-right tabular-nums text-[#111827]">
                  {person.lastContactDate ? (
                    formatKoreanDate(person.lastContactDate)
                  ) : (
                    <span className="text-[#94A3B8]">기록 없음</span>
                  )}
                </dd>
              </div>
            </dl>

            {person.metContext && (
              <div className="mt-5 pt-4 border-t border-[#E5E7EB]">
                <h3 className="text-xs font-semibold text-[#64748B]">만난 계기 · 장소</h3>
                <p className="mt-1.5 text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
                  {person.metContext}
                </p>
              </div>
            )}
          </section>

          <section className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-[#111827] pb-3 border-b border-[#E5E7EB]">
                특정 기억할 것
              </h2>
              {person.specialMemories ? (
                <p className="mt-3 text-[15px] text-[#334155] leading-[1.7] whitespace-pre-wrap">
                  {person.specialMemories}
                </p>
              ) : (
                <p className="mt-3 text-sm text-[#94A3B8]">
                  아직 기록된 내용이 없습니다. 취향, 알레르기, 기억해야 할 이야기를 수정 버튼에서 적어 보세요.
                </p>
              )}
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[#111827] pb-3 border-b border-[#E5E7EB]">
                성격 및 캐릭터 특징
              </h2>
              {person.characterTags.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#475569]">
                  {person.characterTags.map((tag, idx) => (
                    <span key={tag} className="inline-flex items-center gap-2">
                      {idx > 0 && (
                        <span className="text-[#CBD5E1]" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <span>{tag}</span>
                    </span>
                  ))}
                </div>
              )}
              {person.personality ? (
                <p className="mt-3 text-[15px] text-[#334155] leading-[1.7] whitespace-pre-wrap">
                  {person.personality}
                </p>
              ) : (
                <p className="mt-3 text-sm text-[#94A3B8]">
                  상대방의 성향, 대화 스타일, 장점을 기록해 두세요.
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5E7EB] grid sm:grid-cols-2 gap-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#64748B]">앞으로 개선될 부분</h3>
                  <button
                    type="button"
                    onClick={() => onTabChange('plans')}
                    className="text-xs text-[#1E293B] hover:underline whitespace-nowrap"
                  >
                    상세 보기
                  </button>
                </div>
                <p className="mt-2 text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
                  {person.improvements || '작성된 메모 없음'}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#64748B]">함께 할 수 있는 것들</h3>
                  <button
                    type="button"
                    onClick={() => onTabChange('plans')}
                    className="text-xs text-[#1E293B] hover:underline whitespace-nowrap"
                  >
                    상세 보기
                  </button>
                </div>
                <p className="mt-2 text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
                  {person.togetherPlans || '작성된 메모 없음'}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Exchanges Timeline */}
      {activeTab === 'exchanges' && (
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B] tabular-nums">
              <span>전체 {exchangeCounts.all}건</span>
              <span aria-hidden="true">·</span>
              <span>준 것 {exchangeCounts.given}건</span>
              <span aria-hidden="true">·</span>
              <span>받은 것 {exchangeCounts.received}건</span>
              <span aria-hidden="true">·</span>
              <span>함께한 것 {exchangeCounts.shared}건</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
                {(['all', 'given', 'received', 'shared'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDirFilter(key)}
                    className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      dirFilter === key
                        ? 'bg-white text-[#111827] shadow-sm'
                        : 'text-[#64748B] hover:text-[#111827]'
                    }`}
                  >
                    {key === 'all' ? '전체' : DIRECTION_LABELS[key]}
                  </button>
                ))}
              </div>

              <select
                aria-label="유형 필터"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value as 'all' | ExchangeCategory)}
                className="px-3 py-1.5 text-xs text-[#334155] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20"
              >
                <option value="all">모든 유형</option>
                {(Object.keys(CATEGORY_LABELS) as ExchangeCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {exchangesLoading ? (
            <div className="py-10 space-y-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 bg-[#F1F5F9] rounded animate-pulse" />
              ))}
            </div>
          ) : filteredExchanges.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-[#334155]">
                {exchanges.length === 0
                  ? '아직 주고받은 내역이 기록되지 않았습니다.'
                  : '선택한 조건에 맞는 내역이 없습니다.'}
              </p>
              <p className="mt-1.5 text-xs text-[#64748B]">
                선물, 식사, 도움, 대화 등 서로 나눈 소중한 순간을 남겨 보세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  if (exchanges.length === 0) {
                    setEditingExchange(null);
                    setExchangeModalOpen(true);
                  } else {
                    setDirFilter('all');
                    setCatFilter('all');
                  }
                }}
                className="mt-5 px-4 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] transition-colors"
              >
                {exchanges.length === 0 ? '첫 내역 기록하기' : '필터 초기화'}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {filteredExchanges.map((ex) => (
                <li
                  key={ex.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 group"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#64748B] tabular-nums">
                      <span>{formatShortDate(ex.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={DIRECTION_TEXT_STYLE[ex.direction]}>
                        {DIRECTION_LABELS[ex.direction]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[ex.category]}</span>
                    </div>
                    <h3 className="mt-1 text-[15px] font-semibold text-[#111827]">
                      {ex.title}
                    </h3>
                    {ex.detail && (
                      <p className="mt-1 text-sm text-[#475569] leading-relaxed whitespace-pre-wrap">
                        {ex.detail}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExchange(ex);
                        setExchangeModalOpen(true);
                      }}
                      aria-label="내역 수정"
                      className="p-1.5 text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] rounded-md transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingExchange(ex)}
                      aria-label="내역 삭제"
                      className="p-1.5 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* TAB 3: Improvements & Together Plans */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6 items-start">
            {/* Improvements Column */}
            <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
              <div className="flex items-baseline justify-between pb-3 border-b border-[#E5E7EB]">
                <h2 className="text-sm font-semibold text-[#111827]">앞으로 개선될 부분</h2>
                <span className="text-xs tabular-nums text-[#64748B]">
                  남은 항목 {improveItems.filter((i) => !i.completed).length} · 완료{' '}
                  {improveItems.filter((i) => i.completed).length}
                </span>
              </div>

              <form onSubmit={(e) => handleAddPlan(e, 'improve')} className="mt-4 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.planContentMax}
                    value={improveDraft}
                    onChange={(e) => setImproveDraft(e.target.value)}
                    placeholder="개선하고 싶은 소통 방식이나 습관 입력"
                    className="flex-1 min-w-0 px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                  <button
                    type="submit"
                    disabled={addingKind === 'improve' || !improveDraft.trim()}
                    className="px-3.5 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                  >
                    추가
                  </button>
                </div>
                <input
                  type="date"
                  aria-label="개선 목표일"
                  value={improveDate}
                  onChange={(e) => setImproveDate(e.target.value)}
                  className="px-2.5 py-1 text-xs tabular-nums text-[#475569] bg-white border border-[#E5E7EB] rounded-md"
                />
              </form>

              {plansLoading ? (
                <div className="mt-5 space-y-3">
                  <div className="h-10 bg-[#F1F5F9] rounded animate-pulse" />
                  <div className="h-10 bg-[#F1F5F9] rounded animate-pulse" />
                </div>
              ) : improveItems.length === 0 ? (
                <p className="mt-6 text-xs text-[#94A3B8]">
                  등록된 개선 항목이 없습니다. 작은 다짐부터 하나씩 적어 보세요.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#F1F5F9]">
                  {improveItems.map((item) => (
                    <li key={item.id} className="py-3 flex items-start gap-3 group">
                      <button
                        type="button"
                        onClick={() => handleTogglePlan(item)}
                        aria-label={item.completed ? '완료 취소' : '완료 표시'}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          item.completed
                            ? 'bg-[#1E293B] border-[#1E293B] text-white'
                            : 'border-[#94A3B8] bg-white hover:border-[#1E293B]'
                        }`}
                      >
                        {item.completed && <Check className="w-3 h-3" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm leading-snug ${
                            item.completed ? 'line-through text-[#94A3B8]' : 'text-[#111827]'
                          }`}
                        >
                          {item.content}
                        </p>
                        {item.targetDate && (
                          <p className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">
                            목표 {formatShortDate(item.targetDate)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(item.id)}
                        aria-label="항목 삭제"
                        className="p-1 text-[#94A3B8] hover:text-[#B91C1C] sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Together Plans Column */}
            <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
              <div className="flex items-baseline justify-between pb-3 border-b border-[#E5E7EB]">
                <h2 className="text-sm font-semibold text-[#111827]">함께 할 수 있는 것들</h2>
                <span className="text-xs tabular-nums text-[#64748B]">
                  남은 항목 {togetherItems.filter((i) => !i.completed).length} · 완료{' '}
                  {togetherItems.filter((i) => i.completed).length}
                </span>
              </div>

              <form onSubmit={(e) => handleAddPlan(e, 'together')} className="mt-4 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.planContentMax}
                    value={togetherDraft}
                    onChange={(e) => setTogetherDraft(e.target.value)}
                    placeholder="함께 가고 싶은 곳, 하고 싶은 활동 입력"
                    className="flex-1 min-w-0 px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                  <button
                    type="submit"
                    disabled={addingKind === 'together' || !togetherDraft.trim()}
                    className="px-3.5 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                  >
                    추가
                  </button>
                </div>
                <input
                  type="date"
                  aria-label="예정일"
                  value={togetherDate}
                  onChange={(e) => setTogetherDate(e.target.value)}
                  className="px-2.5 py-1 text-xs tabular-nums text-[#475569] bg-white border border-[#E5E7EB] rounded-md"
                />
              </form>

              {plansLoading ? (
                <div className="mt-5 space-y-3">
                  <div className="h-10 bg-[#F1F5F9] rounded animate-pulse" />
                  <div className="h-10 bg-[#F1F5F9] rounded animate-pulse" />
                </div>
              ) : togetherItems.length === 0 ? (
                <p className="mt-6 text-xs text-[#94A3B8]">
                  등록된 계획이 없습니다. 다음에 함께하고 싶은 일을 기록해 보세요.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[#F1F5F9]">
                  {togetherItems.map((item) => (
                    <li key={item.id} className="py-3 flex items-start gap-3 group">
                      <button
                        type="button"
                        onClick={() => handleTogglePlan(item)}
                        aria-label={item.completed ? '완료 취소' : '완료 표시'}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          item.completed
                            ? 'bg-[#1E293B] border-[#1E293B] text-white'
                            : 'border-[#94A3B8] bg-white hover:border-[#1E293B]'
                        }`}
                      >
                        {item.completed && <Check className="w-3 h-3" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm leading-snug ${
                            item.completed ? 'line-through text-[#94A3B8]' : 'text-[#111827]'
                          }`}
                        >
                          {item.content}
                        </p>
                        {item.targetDate && (
                          <p className="mt-0.5 text-[11px] tabular-nums text-[#64748B]">
                            예정 {formatShortDate(item.targetDate)}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(item.id)}
                        aria-label="항목 삭제"
                        className="p-1 text-[#94A3B8] hover:text-[#B91C1C] sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Freeform Reflection Memos */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E5E7EB]">
              <h2 className="text-sm font-semibold text-[#111827]">자유 메모</h2>
              <button
                type="button"
                onClick={handleSaveMemos}
                disabled={!memosDirty || memoSaving}
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                {memoSaving ? '저장 중...' : memosDirty ? '메모 저장' : '저장됨'}
              </button>
            </div>
            <div className="mt-4 grid md:grid-cols-2 gap-5">
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <label htmlFor="memo-imp" className="text-xs font-medium text-[#334155]">
                    앞으로 개선될 부분 메모
                  </label>
                  <span className="text-[11px] tabular-nums text-[#64748B]">
                    {memoImprovements.length}/{FIELD_LIMITS.improvementsMax}
                  </span>
                </div>
                <textarea
                  id="memo-imp"
                  rows={4}
                  maxLength={FIELD_LIMITS.improvementsMax}
                  value={memoImprovements}
                  onChange={(e) => setMemoImprovements(e.target.value)}
                  placeholder="관계에서 돌아보거나 신경 쓰고 싶은 점을 자유롭게 적어 보세요."
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
                />
              </div>
              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <label htmlFor="memo-tog" className="text-xs font-medium text-[#334155]">
                    함께 할 수 있는 것들 메모
                  </label>
                  <span className="text-[11px] tabular-nums text-[#64748B]">
                    {memoTogether.length}/{FIELD_LIMITS.togetherPlansMax}
                  </span>
                </div>
                <textarea
                  id="memo-tog"
                  rows={4}
                  maxLength={FIELD_LIMITS.togetherPlansMax}
                  value={memoTogether}
                  onChange={(e) => setMemoTogether(e.target.value)}
                  placeholder="장기적으로 함께 해보고 싶은 프로젝트, 여행, 일상을 자유롭게 정리하세요."
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
                />
              </div>
            </div>
          </section>
        </div>
      )}

      <ExchangeFormModal
        open={exchangeModalOpen}
        personName={person.name}
        initialExchange={editingExchange}
        onClose={() => {
          setExchangeModalOpen(false);
          setEditingExchange(null);
        }}
        onSubmit={handleExchangeSubmit}
      />

      <ConfirmModal
        open={Boolean(deletingExchange)}
        title="내역 삭제"
        description={
          deletingExchange
            ? `'${deletingExchange.title}' 기록을 삭제하시겠습니까? 삭제된 내역은 복구할 수 없습니다.`
            : ''
        }
        confirmLabel="삭제"
        danger
        busy={deletingBusy}
        onConfirm={handleDeleteExchangeConfirm}
        onCancel={() => setDeletingExchange(null)}
      />
    </div>
  );
}
