import { useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Search, Star, X } from 'lucide-react';
import {
  AVATAR_TONES,
  PersonRecord,
  RELATIONSHIP_OPTIONS,
} from '../types/models';
import {
  formatDDay,
  formatShortDate,
  getInitials,
  getNextAnnualDDay,
} from '../lib/dates';

interface PeopleDirectoryViewProps {
  title: string;
  people: PersonRecord[];
  totalPeopleCount: number;
  loading: boolean;
  seeding: boolean;
  onSelectPerson: (personId: string) => void;
  onToggleFavorite: (person: PersonRecord) => void;
  onOpenNewPerson: () => void;
  onSeedSamples: () => void;
}

type SortKey = 'default' | 'name' | 'lastContact' | 'birthday';
type ViewMode = 'table' | 'grid';

export function PeopleDirectoryView({
  title,
  people,
  totalPeopleCount,
  loading,
  seeding,
  onSelectPerson,
  onToggleFavorite,
  onOpenNewPerson,
  onSeedSamples,
}: PeopleDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [relationshipFilter, setRelationshipFilter] = useState<string>('전체');
  const [sortBy, setSortBy] = useState<SortKey>('default');
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = people.filter((p) => {
      if (relationshipFilter !== '전체' && p.relationship !== relationshipFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        p.name,
        p.phone,
        p.address,
        p.relationship,
        p.metContext,
        p.specialMemories,
        p.personality,
        p.improvements,
        p.togetherPlans,
        p.characterTags.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name, 'ko-KR');
      }
      if (sortBy === 'lastContact') {
        return (b.lastContactDate || '').localeCompare(a.lastContactDate || '');
      }
      if (sortBy === 'birthday') {
        const da =
          a.birthDate && a.birthCalendar === 'solar'
            ? getNextAnnualDDay(a.birthDate)?.daysLeft ?? 9999
            : 9999;
        const db =
          b.birthDate && b.birthCalendar === 'solar'
            ? getNextAnnualDDay(b.birthDate)?.daysLeft ?? 9999
            : 9999;
        return da - db;
      }
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return a.name.localeCompare(b.name, 'ko-KR');
    });
    return sorted;
  }, [people, relationshipFilter, searchQuery, sortBy]);

  const hasFilters = Boolean(searchQuery.trim() || relationshipFilter !== '전체');

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#111827]">{title}</h1>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {hasFilters ? `검색 결과 ${filtered.length}명 / 전체 ${people.length}명` : `총 ${people.length}명`}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewPerson}
          className="self-start sm:self-center inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          새 인물 등록
        </button>
      </div>

      {/* Search + Sort + View Controls */}
      {totalPeopleCount > 0 && (
        <div className="space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="이름, 전화번호, 기억할 것, 성격, 키워드 검색"
                className="w-full pl-9 pr-8 py-2 text-sm text-[#111827] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20 focus:border-[#1E293B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="검색어 지우기"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#334155]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="정렬 기준"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="px-3 py-2 text-xs font-medium text-[#334155] bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E293B]/20"
              >
                <option value="default">즐겨찾기 · 이름순</option>
                <option value="name">이름 가나다순</option>
                <option value="lastContact">최근 연락순</option>
                <option value="birthday">다가오는 생일순</option>
              </select>

              <div className="flex items-center gap-0.5 p-1 bg-[#EAECEF] rounded-md" role="group" aria-label="보기 방식">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="표 보기"
                  className={`p-1.5 rounded transition-colors ${
                    viewMode === 'table'
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="카드 보기"
                  className={`p-1.5 rounded transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#64748B] hover:text-[#111827]'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Relationship Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {(['전체', ...RELATIONSHIP_OPTIONS] as const).map((rel) => {
              const active = relationshipFilter === rel;
              return (
                <button
                  key={rel}
                  type="button"
                  onClick={() => setRelationshipFilter(rel)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1E293B] text-white'
                      : 'text-[#475569] hover:bg-[#EAECEF] hover:text-[#111827]'
                  }`}
                >
                  {rel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Content States */}
      {loading ? (
        <div className="bg-white border border-[#E5E7EB] rounded-lg divide-y divide-[#F1F5F9]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[58px] px-5 flex items-center gap-3 animate-pulse">
              <div className="w-8 h-8 rounded-md bg-[#E5E7EB]" />
              <div className="h-4 w-28 rounded bg-[#E5E7EB]" />
              <div className="h-4 w-36 rounded bg-[#F1F5F9] ml-auto" />
            </div>
          ))}
        </div>
      ) : totalPeopleCount === 0 ? (
        <section className="bg-white border border-[#E5E7EB] rounded-lg px-6 py-16 text-center">
          <h2 className="text-base font-semibold text-[#111827]">
            첫 번째 인연을 기록해 보세요
          </h2>
          <p className="mt-2 text-sm text-[#64748B] max-w-md mx-auto leading-relaxed">
            소중한 사람의 이름과 연락처, 생년월일, 만난 날의 기억, 성격 특징,
            주고받은 내역과 함께하고 싶은 계획을 한곳에 저장할 수 있습니다.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenNewPerson}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              첫 인물 등록하기
            </button>
            <button
              type="button"
              onClick={onSeedSamples}
              disabled={seeding}
              className="px-5 py-2.5 text-sm font-medium text-[#334155] bg-white border border-[#D1D5DB] rounded-md hover:bg-[#F8FAFC] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {seeding ? '불러오는 중...' : '샘플 데이터로 둘러보기'}
            </button>
          </div>
        </section>
      ) : filtered.length === 0 ? (
        <section className="bg-white border border-[#E5E7EB] rounded-lg px-6 py-14 text-center">
          <p className="text-sm font-medium text-[#334155]">
            조건에 일치하는 인물이 없습니다.
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            다른 검색어를 입력하거나 필터를 초기화해 보세요.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setRelationshipFilter('전체');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-[#1E293B] bg-[#F1F5F9] rounded-md hover:bg-[#E2E8F0] transition-colors"
            >
              필터 초기화
            </button>
          )}
        </section>
      ) : viewMode === 'table' ? (
        <section className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-xs font-medium text-[#64748B] bg-[#FAFAFB]">
                  <th className="py-3 pl-5 pr-3">이름</th>
                  <th className="py-3 px-3">관계</th>
                  <th className="py-3 px-3">전화번호</th>
                  <th className="py-3 px-3 hidden md:table-cell">생년월일</th>
                  <th className="py-3 px-3 hidden lg:table-cell">만난 날</th>
                  <th className="py-3 px-3 hidden sm:table-cell">최근 연락</th>
                  <th className="py-3 pl-3 pr-5 text-right w-12">고정</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filtered.map((person) => {
                  const tone = AVATAR_TONES[person.avatarTone] || AVATAR_TONES.slate;
                  const birthDDay =
                    person.birthDate && person.birthCalendar === 'solar'
                      ? getNextAnnualDDay(person.birthDate)
                      : null;
                  return (
                    <tr
                      key={person.id}
                      onClick={() => onSelectPerson(person.id)}
                      className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3">
                        <div className="flex items-center gap-3 min-w-[140px]">
                          <div
                            className={`w-8 h-8 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${tone.bg} ${tone.text}`}
                          >
                            {getInitials(person.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#111827] truncate">
                              {person.name}
                            </div>
                            {person.characterTags.length > 0 && (
                              <div className="text-[11px] text-[#64748B] truncate max-w-[180px]">
                                {person.characterTags.slice(0, 3).join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[#475569] whitespace-nowrap">
                        {person.relationship || '—'}
                      </td>
                      <td className="py-3 px-3 text-[#334155] tabular-nums whitespace-nowrap">
                        {person.phone || <span className="text-[#CBD5E1]">—</span>}
                      </td>
                      <td className="py-3 px-3 hidden md:table-cell text-[#475569] tabular-nums whitespace-nowrap">
                        {person.birthDate ? (
                          <span>
                            {formatShortDate(person.birthDate)}
                            {person.birthCalendar === 'lunar' ? (
                              <span className="ml-1 text-[11px] text-[#64748B]">음</span>
                            ) : birthDDay && birthDDay.daysLeft <= 30 ? (
                              <span className="ml-1.5 text-[11px] font-medium text-[#B45309]">
                                {formatDDay(birthDDay.daysLeft)}
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          <span className="text-[#CBD5E1]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 hidden lg:table-cell text-[#475569] tabular-nums whitespace-nowrap">
                        {person.metDate ? (
                          formatShortDate(person.metDate)
                        ) : (
                          <span className="text-[#CBD5E1]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 hidden sm:table-cell text-[#64748B] tabular-nums whitespace-nowrap">
                        {person.lastContactDate ? (
                          formatShortDate(person.lastContactDate)
                        ) : (
                          <span className="text-[#CBD5E1]">—</span>
                        )}
                      </td>
                      <td
                        className="py-3 pl-3 pr-5 text-right"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(person);
                        }}
                      >
                        <button
                          type="button"
                          aria-label={person.isFavorite ? `${person.name} 즐겨찾기 해제` : `${person.name} 즐겨찾기 추가`}
                          className="p-1.5 rounded hover:bg-[#EAECEF] transition-colors"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              person.isFavorite
                                ? 'fill-[#B45309] text-[#B45309]'
                                : 'text-[#CBD5E1] hover:text-[#64748B]'
                            }`}
                          />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((person) => {
            const tone = AVATAR_TONES[person.avatarTone] || AVATAR_TONES.slate;
            const birthDDay =
              person.birthDate && person.birthCalendar === 'solar'
                ? getNextAnnualDDay(person.birthDate)
                : null;
            return (
              <article
                key={person.id}
                onClick={() => onSelectPerson(person.id)}
                className="bg-white border border-[#E5E7EB] rounded-lg p-5 hover:border-[#CBD5E1] cursor-pointer transition-colors flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${tone.bg} ${tone.text}`}
                      >
                        {getInitials(person.name)}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[15px] font-semibold text-[#111827] truncate">
                          {person.name}
                        </h2>
                        <div className="text-xs text-[#64748B] flex items-center gap-1.5 tabular-nums">
                          <span>{person.relationship || '미분류'}</span>
                          {birthDDay && birthDDay.daysLeft <= 60 && (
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
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(person);
                      }}
                      aria-label={person.isFavorite ? `${person.name} 즐겨찾기 해제` : `${person.name} 즐겨찾기 추가`}
                      className="p-1 text-[#CBD5E1] hover:text-[#64748B] shrink-0"
                    >
                      <Star
                        className={`w-4 h-4 ${person.isFavorite ? 'fill-[#B45309] text-[#B45309]' : ''}`}
                      />
                    </button>
                  </div>

                  {(person.specialMemories || person.personality) && (
                    <p className="mt-3.5 text-sm text-[#475569] leading-relaxed line-clamp-2">
                      {person.specialMemories || person.personality}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-xs text-[#64748B] tabular-nums">
                  <span className="truncate">{person.phone || '연락처 미입력'}</span>
                  <span className="shrink-0">
                    {person.lastContactDate ? formatShortDate(person.lastContactDate) : '연락 기록 없음'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
