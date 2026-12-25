import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  LogOut,
  Menu,
  NotebookPen,
  Plus,
  Star,
  Users,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SignInScreen } from './components/SignInScreen';
import { PeopleDirectoryView } from './components/PeopleDirectoryView';
import { DetailTab, PersonDetailView } from './components/PersonDetailView';
import { AnniversariesView } from './components/AnniversariesView';
import { MemosOverviewView } from './components/MemosOverviewView';
import { PersonFormModal } from './components/PersonFormModal';
import { ConfirmModal } from './components/ConfirmModal';
import {
  createPerson,
  deletePersonWithSubcollections,
  seedSamplePeople,
  subscribePeople,
  togglePersonFavorite,
  updatePerson,
} from './services/firestoreService';
import { getNextAnnualDDay } from './lib/dates';
import { PersonFormValues, PersonRecord } from './types/models';

type NavSection = 'all' | 'favorites' | 'anniversaries' | 'memos';

function Workspace() {
  const { user, authReady, logOut } = useAuth();
  const [people, setPeople] = useState<PersonRecord[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [navSection, setNavSection] = useState<NavSection>('all');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('profile');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [personModalOpen, setPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<PersonRecord | null>(null);
  const [deletingPerson, setDeletingPerson] = useState<PersonRecord | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [toast, setToast] = useState<string | null>(null);

  const uid = user?.uid;
  const emailVerified = Boolean(user?.emailVerified);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setPeople([]);
      setPeopleLoading(false);
      return;
    }

    setPeopleLoading(true);
    setLoadError(null);

    const unsubscribe = subscribePeople(
      uid,
      (items) => {
        setPeople(items);
        setPeopleLoading(false);
      },
      (err) => {
        if (err.message.toLowerCase().includes('quota')) {
          setLoadError('오늘의 무료 데이터베이스 사용 한도를 초과했습니다. 내일 다시 이용해 주세요.');
        } else {
          setLoadError('인물 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        }
        setPeopleLoading(false);
      }
    );

    return unsubscribe;
  }, [authReady, uid, emailVerified]);

  const selectedPerson = useMemo(
    () => (selectedPersonId ? people.find((p) => p.id === selectedPersonId) ?? null : null),
    [people, selectedPersonId]
  );

  const favoritePeople = useMemo(() => people.filter((p) => p.isFavorite), [people]);

  const upcomingCount = useMemo(() => {
    let count = 0;
    for (const p of people) {
      if (p.birthDate && p.birthCalendar === 'solar') {
        const d = getNextAnnualDDay(p.birthDate);
        if (d && d.daysLeft <= 60) count += 1;
      }
      if (p.metDate) {
        const d = getNextAnnualDDay(p.metDate);
        if (d && d.yearsTurning > 0 && d.daysLeft <= 60) count += 1;
      }
    }
    return count;
  }, [people]);

  const notify = (msg: string) => setToast(msg);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <p className="text-sm text-[#64748B]">불러오는 중...</p>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return <SignInScreen />;
  }

  const handlePersonSubmit = async (values: PersonFormValues) => {
    if (editingPerson) {
      await updatePerson(user.uid, editingPerson.id, values);
      notify('인물 정보가 수정되었습니다.');
    } else {
      const newId = await createPerson(user.uid, values);
      setSelectedPersonId(newId);
      setDetailTab('profile');
      notify('새 인물이 등록되었습니다.');
    }
  };

  const handleToggleFavorite = async (person: PersonRecord) => {
    try {
      await togglePersonFavorite(user.uid, person.id, !person.isFavorite);
    } catch {
      notify('즐겨찾기 상태를 변경하지 못했습니다.');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingPerson) return;
    setDeletingBusy(true);
    try {
      await deletePersonWithSubcollections(user.uid, deletingPerson.id);
      if (selectedPersonId === deletingPerson.id) {
        setSelectedPersonId(null);
      }
      setDeletingPerson(null);
      notify('인물 기록이 삭제되었습니다.');
    } catch {
      notify('삭제 중 문제가 발생했습니다.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    try {
      await seedSamplePeople(user.uid);
      notify('샘플 인물 3명이 추가되었습니다.');
    } catch {
      notify('샘플 데이터를 불러오지 못했습니다.');
    } finally {
      setSeeding(false);
    }
  };

  const navigate = (section: NavSection) => {
    setNavSection(section);
    setSelectedPersonId(null);
    setMobileNavOpen(false);
  };

  const navItems: { key: NavSection; label: string; count?: number; icon: typeof Users }[] = [
    { key: 'all', label: '전체 인물', count: people.length, icon: Users },
    { key: 'favorites', label: '즐겨찾기', count: favoritePeople.length, icon: Star },
    { key: 'anniversaries', label: '생일 · 기념일', count: upcomingCount, icon: Calendar },
    { key: 'memos', label: '개선 · 계획 메모', icon: NotebookPen },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 flex items-center justify-between border-b border-[#E5E7EB]">
        <button
          type="button"
          onClick={() => navigate('all')}
          className="text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap"
        >
          인연수첩
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="메뉴 닫기"
          className="lg:hidden p-1 text-[#64748B] hover:text-[#111827]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4">
        <button
          type="button"
          onClick={() => {
            setEditingPerson(null);
            setPersonModalOpen(true);
            setMobileNavOpen(false);
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          새 인물 등록
        </button>
      </div>

      <nav className="flex-1 px-3 space-y-1" aria-label="주 메뉴">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = !selectedPerson && navSection === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.key)}
              className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#EAECEF] text-[#111827]'
                  : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#111827]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {typeof item.count === 'number' && (
                <span className="text-xs tabular-nums text-[#64748B]">{item.count}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E5E7EB]">
        <div className="flex items-center gap-2.5 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || '사용자'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E5E7EB]"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#E2E8F0] text-[#1E293B] text-xs font-semibold flex items-center justify-center shrink-0">
              {(user.displayName || user.email || 'U')[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#111827] truncate">
              {user.displayName || '사용자'}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={logOut}
            aria-label="로그아웃"
            title="로그아웃"
            className="p-1.5 text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] rounded-md transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[240px] shrink-0 bg-white border-r border-[#E5E7EB] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-[#0F172A]/40"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-[260px] max-w-[85vw] h-full bg-white border-r border-[#E5E7EB]"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-white border-b border-[#E5E7EB]">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="메뉴 열기"
            className="p-1.5 text-[#334155] hover:bg-[#F1F5F9] rounded-md"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('all')}
            className="text-base font-bold tracking-tight text-[#111827]"
          >
            인연수첩
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingPerson(null);
              setPersonModalOpen(true);
            }}
            aria-label="새 인물 등록"
            className="p-1.5 text-white bg-[#1E293B] rounded-md"
          >
            <Plus className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 w-full max-w-[1180px] mx-auto px-5 py-6 md:px-8 md:py-8">
          {loadError && (
            <div
              className="mb-6 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3"
              role="alert"
            >
              {loadError}
            </div>
          )}

          {selectedPerson ? (
            <PersonDetailView
              userId={user.uid}
              person={selectedPerson}
              activeTab={detailTab}
              onTabChange={setDetailTab}
              onBack={() => setSelectedPersonId(null)}
              onEdit={() => {
                setEditingPerson(selectedPerson);
                setPersonModalOpen(true);
              }}
              onDelete={() => setDeletingPerson(selectedPerson)}
              onToggleFavorite={() => handleToggleFavorite(selectedPerson)}
              onNotify={notify}
            />
          ) : navSection === 'anniversaries' ? (
            <AnniversariesView
              people={people}
              onSelectPerson={(id) => {
                setSelectedPersonId(id);
                setDetailTab('profile');
              }}
            />
          ) : navSection === 'memos' ? (
            <MemosOverviewView
              people={people}
              onSelectPersonPlans={(id) => {
                setSelectedPersonId(id);
                setDetailTab('plans');
              }}
            />
          ) : (
            <PeopleDirectoryView
              title={navSection === 'favorites' ? '즐겨찾기 인물' : '전체 인물'}
              people={navSection === 'favorites' ? favoritePeople : people}
              totalPeopleCount={people.length}
              loading={peopleLoading}
              seeding={seeding}
              onSelectPerson={(id) => {
                setSelectedPersonId(id);
                setDetailTab('profile');
              }}
              onToggleFavorite={handleToggleFavorite}
              onOpenNewPerson={() => {
                setEditingPerson(null);
                setPersonModalOpen(true);
              }}
              onSeedSamples={handleSeedSamples}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <PersonFormModal
        open={personModalOpen}
        initialPerson={editingPerson}
        onClose={() => {
          setPersonModalOpen(false);
          setEditingPerson(null);
        }}
        onSubmit={handlePersonSubmit}
      />

      <ConfirmModal
        open={Boolean(deletingPerson)}
        title="인물 기록 삭제"
        description={
          deletingPerson
            ? `${deletingPerson.name}님의 기본 정보와 주고받은 내역, 계획 항목이 모두 삭제됩니다. 계속하시겠습니까?`
            : ''
        }
        confirmLabel="삭제"
        danger
        busy={deletingBusy}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeletingPerson(null)}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-4 py-2.5 text-sm font-medium text-white bg-[#1E293B] rounded-md shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Workspace />
    </AuthProvider>
  );
}
