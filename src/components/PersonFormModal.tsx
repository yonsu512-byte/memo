import { FormEvent, KeyboardEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  AVATAR_TONE_KEYS,
  AVATAR_TONES,
  FIELD_LIMITS,
  PersonFormValues,
  PersonRecord,
  RELATIONSHIP_OPTIONS,
} from '../types/models';
import { validateAndSanitizePerson } from '../lib/validation';

interface PersonFormModalProps {
  open: boolean;
  initialPerson?: PersonRecord | null;
  onClose: () => void;
  onSubmit: (values: PersonFormValues) => Promise<void>;
}

const EMPTY_FORM: PersonFormValues = {
  name: '',
  phone: '',
  address: '',
  birthDate: '',
  birthCalendar: 'solar',
  relationship: '친구',
  metDate: '',
  metContext: '',
  specialMemories: '',
  personality: '',
  characterTags: [],
  improvements: '',
  togetherPlans: '',
  isFavorite: false,
  lastContactDate: '',
  avatarTone: 'slate',
};

export function PersonFormModal({
  open,
  initialPerson,
  onClose,
  onSubmit,
}: PersonFormModalProps) {
  const [form, setForm] = useState<PersonFormValues>(EMPTY_FORM);
  const [tagDraft, setTagDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialPerson) {
      setForm({
        name: initialPerson.name,
        phone: initialPerson.phone,
        address: initialPerson.address,
        birthDate: initialPerson.birthDate,
        birthCalendar: initialPerson.birthCalendar,
        relationship: initialPerson.relationship,
        metDate: initialPerson.metDate,
        metContext: initialPerson.metContext,
        specialMemories: initialPerson.specialMemories,
        personality: initialPerson.personality,
        characterTags: [...initialPerson.characterTags],
        improvements: initialPerson.improvements,
        togetherPlans: initialPerson.togetherPlans,
        isFavorite: initialPerson.isFavorite,
        lastContactDate: initialPerson.lastContactDate,
        avatarTone: initialPerson.avatarTone,
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setTagDraft('');
    setError(null);
  }, [open, initialPerson]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, saving, onClose]);

  if (!open) return null;

  const addTag = () => {
    const clean = tagDraft.trim().slice(0, FIELD_LIMITS.characterTagMaxLength);
    if (!clean) return;
    if (form.characterTags.includes(clean)) {
      setTagDraft('');
      return;
    }
    if (form.characterTags.length >= FIELD_LIMITS.characterTagsMaxCount) {
      setError(`성격 키워드는 최대 ${FIELD_LIMITS.characterTagsMaxCount}개까지 추가할 수 있습니다.`);
      return;
    }
    setError(null);
    setForm((prev) => ({ ...prev, characterTags: [...prev.characterTags, clean] }));
    setTagDraft('');
  };

  const handleTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addTag();
    }
  };

  const removeTag = (target: string) => {
    setForm((prev) => ({
      ...prev,
      characterTags: prev.characterTags.filter((t) => t !== target),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const pendingTags = tagDraft.trim()
      ? [...form.characterTags, tagDraft.trim()]
      : form.characterTags;

    const { data, error: validationError } = validateAndSanitizePerson({
      ...form,
      characterTags: pendingTags,
    });
    if (validationError || !data) {
      setError(validationError || '입력 값을 확인해 주세요.');
      return;
    }

    setSaving(true);
    try {
      await onSubmit(data);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장 중 문제가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="person-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white border border-[#E5E7EB] rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h2 id="person-modal-title" className="text-base font-semibold text-[#111827]">
            {initialPerson ? '인물 정보 수정' : '새 인물 등록'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="닫기"
            className="p-1.5 text-[#64748B] hover:text-[#111827] rounded-md hover:bg-[#F1F5F9] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            {error && (
              <div
                className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5"
                role="alert"
              >
                {error}
              </div>
            )}

            {/* Section 1: Basic Profile */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-[#111827] pb-2 border-b border-[#E5E7EB] w-full">
                기본 정보
              </legend>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="p-name" className="block text-xs font-medium text-[#334155] mb-1.5">
                    이름 <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="p-name"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nameMax}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="예: 김서연"
                    className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                </div>

                <div>
                  <label htmlFor="p-rel" className="block text-xs font-medium text-[#334155] mb-1.5">
                    관계
                  </label>
                  <select
                    id="p-rel"
                    value={
                      RELATIONSHIP_OPTIONS.includes(
                        form.relationship as (typeof RELATIONSHIP_OPTIONS)[number]
                      )
                        ? form.relationship
                        : '기타'
                    }
                    onChange={(e) => setForm({ ...form, relationship: e.target.value })}
                    className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  >
                    {RELATIONSHIP_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="p-phone" className="block text-xs font-medium text-[#334155] mb-1.5">
                    전화번호
                  </label>
                  <input
                    id="p-phone"
                    type="tel"
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="010-0000-0000"
                    className="w-full px-3 py-2 text-sm tabular-nums text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                </div>

                <div>
                  <label htmlFor="p-birth" className="block text-xs font-medium text-[#334155] mb-1.5">
                    생년월일
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="p-birth"
                      type="date"
                      value={form.birthDate}
                      onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                      className="flex-1 min-w-0 px-3 py-2 text-sm tabular-nums text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                    />
                    <select
                      aria-label="생년월일 양력 음력 선택"
                      value={form.birthCalendar}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          birthCalendar: e.target.value === 'lunar' ? 'lunar' : 'solar',
                        })
                      }
                      className="px-2.5 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                    >
                      <option value="solar">양력</option>
                      <option value="lunar">음력</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="p-addr" className="block text-xs font-medium text-[#334155] mb-1.5">
                  주소
                </label>
                <input
                  id="p-addr"
                  type="text"
                  maxLength={FIELD_LIMITS.addressMax}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="거주지 또는 근무지 주소"
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#334155] mr-1">이니셜 색상</span>
                  {AVATAR_TONE_KEYS.map((tone) => {
                    const active = form.avatarTone === tone;
                    return (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setForm({ ...form, avatarTone: tone })}
                        title={AVATAR_TONES[tone].label}
                        aria-label={`이니셜 색상 ${AVATAR_TONES[tone].label}`}
                        className={`w-6 h-6 rounded-full ${AVATAR_TONES[tone].swatch} transition-transform ${
                          active ? 'ring-2 ring-offset-2 ring-[#1E293B] scale-105' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFavorite}
                    onChange={(e) => setForm({ ...form, isFavorite: e.target.checked })}
                    className="w-4 h-4 accent-[#1E293B] rounded"
                  />
                  즐겨찾기에 고정
                </label>
              </div>
            </fieldset>

            {/* Section 2: Meeting & Memories */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-[#111827] pb-2 border-b border-[#E5E7EB] w-full">
                만난 날과 기억할 것
              </legend>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="p-met-date" className="block text-xs font-medium text-[#334155] mb-1.5">
                    처음 만난 날
                  </label>
                  <input
                    id="p-met-date"
                    type="date"
                    value={form.metDate}
                    onChange={(e) => setForm({ ...form, metDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm tabular-nums text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                </div>
                <div>
                  <label htmlFor="p-last-date" className="block text-xs font-medium text-[#334155] mb-1.5">
                    최근 연락·만남일
                  </label>
                  <input
                    id="p-last-date"
                    type="date"
                    value={form.lastContactDate}
                    onChange={(e) => setForm({ ...form, lastContactDate: e.target.value })}
                    className="w-full px-3 py-2 text-sm tabular-nums text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="p-met-ctx" className="block text-xs font-medium text-[#334155] mb-1.5">
                  만난 계기 · 장소
                </label>
                <input
                  id="p-met-ctx"
                  type="text"
                  maxLength={FIELD_LIMITS.metContextMax}
                  value={form.metContext}
                  onChange={(e) => setForm({ ...form, metContext: e.target.value })}
                  placeholder="예: 대학교 독서 모임, 신규 프로젝트 협업"
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <label htmlFor="p-memories" className="text-xs font-medium text-[#334155]">
                    특정 기억할 것 (취향, 알레르기, 중요한 이야기)
                  </label>
                  <span className="text-[11px] tabular-nums text-[#64748B]">
                    {form.specialMemories.length}/{FIELD_LIMITS.specialMemoriesMax}
                  </span>
                </div>
                <textarea
                  id="p-memories"
                  rows={3}
                  maxLength={FIELD_LIMITS.specialMemoriesMax}
                  value={form.specialMemories}
                  onChange={(e) => setForm({ ...form, specialMemories: e.target.value })}
                  placeholder="예: 좋아하는 음식·음료, 피해야 할 알레르기, 가족 이야기, 기념일 등"
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
                />
              </div>
            </fieldset>

            {/* Section 3: Personality */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-[#111827] pb-2 border-b border-[#E5E7EB] w-full">
                성격 및 캐릭터 특징
              </legend>

              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <label htmlFor="p-personality" className="text-xs font-medium text-[#334155]">
                    성격 · 말투 · 행동 특징
                  </label>
                  <span className="text-[11px] tabular-nums text-[#64748B]">
                    {form.personality.length}/{FIELD_LIMITS.personalityMax}
                  </span>
                </div>
                <textarea
                  id="p-personality"
                  rows={3}
                  maxLength={FIELD_LIMITS.personalityMax}
                  value={form.personality}
                  onChange={(e) => setForm({ ...form, personality: e.target.value })}
                  placeholder="예: 차분하고 경청을 잘함, 약속 시간을 중요시함, 직설적이지만 책임감이 강함"
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
                />
              </div>

              <div>
                <label htmlFor="p-tag-input" className="block text-xs font-medium text-[#334155] mb-1.5">
                  성격 키워드 (최대 {FIELD_LIMITS.characterTagsMaxCount}개, Enter로 추가)
                </label>
                <div className="flex gap-2">
                  <input
                    id="p-tag-input"
                    type="text"
                    maxLength={FIELD_LIMITS.characterTagMaxLength}
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    placeholder="예: 신중함, 유머러스, 시간엄수"
                    className="flex-1 px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    className="px-4 py-2 text-sm font-medium text-[#1E293B] bg-[#F1F5F9] rounded-md hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
                  >
                    추가
                  </button>
                </div>
                {form.characterTags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#334155]">
                    {form.characterTags.map((tag) => (
                      <span key={tag} className="inline-flex items-center gap-1">
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() => removeTag(tag)}
                          aria-label={`${tag} 키워드 삭제`}
                          className="text-[#94A3B8] hover:text-[#B91C1C]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </fieldset>

            {/* Section 4: Future Growth & Together Plans */}
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-[#111827] pb-2 border-b border-[#E5E7EB] w-full">
                관계 메모 (개선할 부분 · 함께할 것)
              </legend>

              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <label htmlFor="p-improve" className="text-xs font-medium text-[#334155]">
                    앞으로 개선될 부분 / 나의 태도 메모
                  </label>
                  <span className="text-[11px] tabular-nums text-[#64748B]">
                    {form.improvements.length}/{FIELD_LIMITS.improvementsMax}
                  </span>
                </div>
                <textarea
                  id="p-improve"
                  rows={2}
                  maxLength={FIELD_LIMITS.improvementsMax}
                  value={form.improvements}
                  onChange={(e) => setForm({ ...form, improvements: e.target.value })}
                  placeholder="예: 연락이 뜸해지지 않도록 한 달에 한 번 먼저 안부 묻기"
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
                />
              </div>

              <div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <label htmlFor="p-together" className="text-xs font-medium text-[#334155]">
                    함께 할 수 있는 것들
                  </label>
                  <span className="text-[11px] tabular-nums text-[#64748B]">
                    {form.togetherPlans.length}/{FIELD_LIMITS.togetherPlansMax}
                  </span>
                </div>
                <textarea
                  id="p-together"
                  rows={2}
                  maxLength={FIELD_LIMITS.togetherPlansMax}
                  value={form.togetherPlans}
                  onChange={(e) => setForm({ ...form, togetherPlans: e.target.value })}
                  placeholder="예: 함께 가보고 싶은 장소, 해보고 싶은 활동, 협업 아이디어"
                  className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
                />
              </div>
            </fieldset>
          </div>

          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#E5E7EB] bg-[#FAFAFB]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-[#334155] bg-white border border-[#D1D5DB] rounded-md hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {saving ? '저장 중...' : initialPerson ? '수정 내용 저장' : '인물 등록'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
