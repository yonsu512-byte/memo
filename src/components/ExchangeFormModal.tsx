import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  DIRECTION_LABELS,
  ExchangeCategory,
  ExchangeDirection,
  ExchangeFormValues,
  ExchangeRecord,
  FIELD_LIMITS,
} from '../types/models';
import { getTodayISO } from '../lib/dates';
import { validateAndSanitizeExchange } from '../lib/validation';

interface ExchangeFormModalProps {
  open: boolean;
  personName: string;
  initialExchange?: ExchangeRecord | null;
  onClose: () => void;
  onSubmit: (values: ExchangeFormValues) => Promise<void>;
}

const DIRECTION_KEYS: ExchangeDirection[] = ['given', 'received', 'shared'];
const CATEGORY_KEYS: ExchangeCategory[] = [
  'gift',
  'meal',
  'help',
  'conversation',
  'money',
  'event',
  'other',
];

export function ExchangeFormModal({
  open,
  personName,
  initialExchange,
  onClose,
  onSubmit,
}: ExchangeFormModalProps) {
  const [form, setForm] = useState<ExchangeFormValues>({
    direction: 'shared',
    category: 'meal',
    date: getTodayISO(),
    title: '',
    detail: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialExchange) {
      setForm({
        direction: initialExchange.direction,
        category: initialExchange.category,
        date: initialExchange.date,
        title: initialExchange.title,
        detail: initialExchange.detail,
      });
    } else {
      setForm({
        direction: 'given',
        category: 'gift',
        date: getTodayISO(),
        title: '',
        detail: '',
      });
    }
    setError(null);
  }, [open, initialExchange]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const { data, error: validationError } = validateAndSanitizeExchange(form);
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
      aria-labelledby="exchange-modal-title"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-lg bg-white border border-[#E5E7EB] rounded-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E7EB]">
          <h2 id="exchange-modal-title" className="text-base font-semibold text-[#111827]">
            {initialExchange ? '주고받은 내역 수정' : `${personName}님과 주고받은 내역 기록`}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5"
              role="alert"
            >
              {error}
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-[#334155] mb-1.5">구분</span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-md">
              {DIRECTION_KEYS.map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setForm({ ...form, direction: dir })}
                  className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    form.direction === dir
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  {DIRECTION_LABELS[dir]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ex-cat" className="block text-xs font-medium text-[#334155] mb-1.5">
                유형
              </label>
              <select
                id="ex-cat"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as ExchangeCategory })
                }
                className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
              >
                {CATEGORY_KEYS.map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ex-date" className="block text-xs font-medium text-[#334155] mb-1.5">
                날짜 <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="ex-date"
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ex-title" className="block text-xs font-medium text-[#334155] mb-1.5">
              제목 <span className="text-[#B91C1C]">*</span>
            </label>
            <input
              id="ex-title"
              type="text"
              required
              maxLength={FIELD_LIMITS.exchangeTitleMax}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="예: 생일 축하 원두 선물, 이직 고민 상담 및 저녁 식사"
              className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between mb-1.5">
              <label htmlFor="ex-detail" className="text-xs font-medium text-[#334155]">
                상세 내역 · 메모
              </label>
              <span className="text-[11px] tabular-nums text-[#64748B]">
                {form.detail.length}/{FIELD_LIMITS.exchangeDetailMax}
              </span>
            </div>
            <textarea
              id="ex-detail"
              rows={4}
              maxLength={FIELD_LIMITS.exchangeDetailMax}
              value={form.detail}
              onChange={(e) => setForm({ ...form, detail: e.target.value })}
              placeholder="주고받은 물건이나 말, 고마웠던 점, 기억할 만한 맥락을 기록해 보세요."
              className="w-full px-3 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B] resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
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
              {saving ? '저장 중...' : initialExchange ? '수정 완료' : '기록 저장'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
