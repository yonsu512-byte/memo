import { useMemo } from 'react';
import { AVATAR_TONES, PersonRecord } from '../types/models';
import {
  formatDDay,
  formatKoreanDate,
  getInitials,
  getNextAnnualDDay,
} from '../lib/dates';

interface AnniversariesViewProps {
  people: PersonRecord[];
  onSelectPerson: (personId: string) => void;
}

interface UpcomingEntry {
  key: string;
  person: PersonRecord;
  type: 'birthday' | 'met';
  label: string;
  originDate: string;
  nextDate: string;
  daysLeft: number;
  note: string;
}

export function AnniversariesView({ people, onSelectPerson }: AnniversariesViewProps) {
  const entries = useMemo(() => {
    const list: UpcomingEntry[] = [];
    for (const p of people) {
      if (p.birthDate && p.birthCalendar === 'solar') {
        const info = getNextAnnualDDay(p.birthDate);
        if (info) {
          list.push({
            key: `${p.id}-birth`,
            person: p,
            type: 'birthday',
            label: '생일',
            originDate: p.birthDate,
            nextDate: info.nextDate,
            daysLeft: info.daysLeft,
            note: info.yearsTurning > 0 ? `만 ${info.yearsTurning}세` : '',
          });
        }
      }
      if (p.metDate) {
        const info = getNextAnnualDDay(p.metDate);
        if (info && info.yearsTurning > 0) {
          list.push({
            key: `${p.id}-met`,
            person: p,
            type: 'met',
            label: '만난 날 기념',
            originDate: p.metDate,
            nextDate: info.nextDate,
            daysLeft: info.daysLeft,
            note: `${info.yearsTurning}주년`,
          });
        }
      }
    }
    list.sort((a, b) => a.daysLeft - b.daysLeft);
    return list;
  }, [people]);

  const lunarBirthdays = useMemo(
    () => people.filter((p) => p.birthDate && p.birthCalendar === 'lunar'),
    [people]
  );

  const soonCount = entries.filter((e) => e.daysLeft <= 60).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827]">생일 · 기념일</h1>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            양력 생일 및 처음 만난 날 기준 · 60일 이내 {soonCount}건
          </p>
        </div>
      </div>

      <section className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        {entries.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-medium text-[#334155]">
              표시할 생일이나 기념일이 없습니다.
            </p>
            <p className="mt-1.5 text-xs text-[#64748B]">
              인물 정보에 양력 생년월일이나 처음 만난 날을 입력하면 다가오는 순서대로 정리됩니다.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs font-medium text-[#64748B] bg-[#FAFAFB]">
                  <th className="py-3 pl-5 pr-4">인물</th>
                  <th className="py-3 px-4">일정</th>
                  <th className="py-3 px-4">다음 날짜</th>
                  <th className="py-3 pl-4 pr-5 text-right">남은 날</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {entries.map((entry) => {
                  const tone = AVATAR_TONES[entry.person.avatarTone] || AVATAR_TONES.slate;
                  const urgent = entry.daysLeft <= 30;
                  return (
                    <tr
                      key={entry.key}
                      onClick={() => onSelectPerson(entry.person.id)}
                      className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                    >
                      <td className="py-3 pl-5 pr-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${tone.bg} ${tone.text}`}
                          >
                            {getInitials(entry.person.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium text-[#111827] truncate">
                              {entry.person.name}
                            </div>
                            <div className="text-xs text-[#64748B]">
                              {entry.person.relationship || '미분류'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#334155]">
                        <span>{entry.label}</span>
                        {entry.note && (
                          <span className="ml-2 text-xs text-[#64748B] tabular-nums">
                            · {entry.note}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#475569] tabular-nums whitespace-nowrap">
                        {formatKoreanDate(entry.nextDate)}
                      </td>
                      <td className="py-3 pl-4 pr-5 text-right tabular-nums whitespace-nowrap">
                        <span
                          className={
                            urgent
                              ? 'font-semibold text-[#B45309]'
                              : 'font-medium text-[#475569]'
                          }
                        >
                          {formatDDay(entry.daysLeft)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lunarBirthdays.length > 0 && (
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
          <h2 className="text-sm font-semibold text-[#111827] pb-3 border-b border-[#E5E7EB]">
            음력 생일 참고 목록
          </h2>
          <p className="mt-2 text-xs text-[#64748B]">
            음력 날짜는 매년 양력 기준일이 달라지므로 달력에서 별도로 확인해 주세요.
          </p>
          <ul className="mt-4 divide-y divide-[#F1F5F9] text-sm">
            {lunarBirthdays.map((p) => (
              <li
                key={p.id}
                onClick={() => onSelectPerson(p.id)}
                className="py-3 flex items-center justify-between gap-4 hover:bg-[#F8FAFC] -mx-2 px-2 rounded cursor-pointer transition-colors"
              >
                <span className="font-medium text-[#111827]">
                  {p.name}
                  <span className="ml-2 text-xs font-normal text-[#64748B]">
                    {p.relationship}
                  </span>
                </span>
                <span className="tabular-nums text-[#475569]">
                  {formatKoreanDate(p.birthDate)} (음력)
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
