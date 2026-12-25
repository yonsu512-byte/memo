export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatKoreanDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

export function formatShortDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${y}.${m}.${d}`;
}

function parseLocalDate(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (Number.isNaN(date.getTime())) return null;
  date.setHours(0, 0, 0, 0);
  return date;
}

function getTodayLocal(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

export function getDaysSince(iso: string): number | null {
  const target = parseLocalDate(iso);
  if (!target) return null;
  const today = getTodayLocal();
  const diffMs = today.getTime() - target.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function getNextAnnualDDay(iso: string): { daysLeft: number; nextDate: string; yearsTurning: number } | null {
  const origin = parseLocalDate(iso);
  if (!origin) return null;

  const today = getTodayLocal();
  const month = origin.getMonth();
  const day = origin.getDate();

  let year = today.getFullYear();
  let next = new Date(year, month, day);
  next.setHours(0, 0, 0, 0);

  if (next.getTime() < today.getTime()) {
    year += 1;
    next = new Date(year, month, day);
    next.setHours(0, 0, 0, 0);
  }

  const diffDays = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const nextDate = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  const yearsTurning = next.getFullYear() - origin.getFullYear();

  return { daysLeft: diffDays, nextDate, yearsTurning };
}

export function formatDDay(daysLeft: number): string {
  if (daysLeft === 0) return 'D-Day';
  return `D-${daysLeft}`;
}

export function formatAgeFromBirth(iso: string): number | null {
  const birth = parseLocalDate(iso);
  if (!birth) return null;
  const today = getTodayLocal();
  let age = today.getFullYear() - birth.getFullYear();
  const mDiff = today.getMonth() - birth.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function formatMetDuration(iso: string): string | null {
  const days = getDaysSince(iso);
  if (days === null || days < 0) return null;
  if (days === 0) return '오늘 만남';
  if (days < 365) return `${days + 1}일째`;
  const years = Math.floor(days / 365);
  return `${years}년 · ${(days + 1).toLocaleString('ko-KR')}일째`;
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  if (/^[가-힣]+$/.test(trimmed)) {
    return trimmed.length >= 2 ? trimmed.slice(-2) : trimmed;
  }
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
