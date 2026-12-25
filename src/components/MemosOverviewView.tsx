import { AVATAR_TONES, PersonRecord } from '../types/models';
import { getInitials } from '../lib/dates';

interface MemosOverviewViewProps {
  people: PersonRecord[];
  onSelectPersonPlans: (personId: string) => void;
}

export function MemosOverviewView({
  people,
  onSelectPersonPlans,
}: MemosOverviewViewProps) {
  const withImprovements = people.filter((p) => p.improvements.trim().length > 0);
  const withTogether = people.filter((p) => p.togetherPlans.trim().length > 0);

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#E5E7EB]">
        <h1 className="text-xl font-bold tracking-tight text-[#111827]">
          개선 · 함께할 것 모아보기
        </h1>
        <p className="mt-1 text-xs text-[#64748B] tabular-nums">
          개선 메모 {withImprovements.length}명 · 함께할 계획 메모 {withTogether.length}명
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
          <h2 className="text-sm font-semibold text-[#111827] pb-3 border-b border-[#E5E7EB]">
            앞으로 개선될 부분
          </h2>
          {withImprovements.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#94A3B8]">
              작성된 개선 메모가 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {withImprovements.map((p) => {
                const tone = AVATAR_TONES[p.avatarTone] || AVATAR_TONES.slate;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onSelectPersonPlans(p.id)}
                      className="w-full text-left py-4 flex items-start gap-3 hover:bg-[#F8FAFC] -mx-2 px-2 rounded-md transition-colors"
                    >
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${tone.bg} ${tone.text}`}
                      >
                        {getInitials(p.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2 text-xs text-[#64748B]">
                          <span className="text-sm font-semibold text-[#111827]">{p.name}</span>
                          {p.relationship && <span>{p.relationship}</span>}
                        </div>
                        <p className="mt-1.5 text-sm text-[#475569] leading-relaxed whitespace-pre-wrap">
                          {p.improvements}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
          <h2 className="text-sm font-semibold text-[#111827] pb-3 border-b border-[#E5E7EB]">
            함께 할 수 있는 것들
          </h2>
          {withTogether.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#94A3B8]">
              작성된 함께할 계획 메모가 없습니다.
            </p>
          ) : (
            <ul className="divide-y divide-[#F1F5F9]">
              {withTogether.map((p) => {
                const tone = AVATAR_TONES[p.avatarTone] || AVATAR_TONES.slate;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onSelectPersonPlans(p.id)}
                      className="w-full text-left py-4 flex items-start gap-3 hover:bg-[#F8FAFC] -mx-2 px-2 rounded-md transition-colors"
                    >
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${tone.bg} ${tone.text}`}
                      >
                        {getInitials(p.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2 text-xs text-[#64748B]">
                          <span className="text-sm font-semibold text-[#111827]">{p.name}</span>
                          {p.relationship && <span>{p.relationship}</span>}
                        </div>
                        <p className="mt-1.5 text-sm text-[#475569] leading-relaxed whitespace-pre-wrap">
                          {p.togetherPlans}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
