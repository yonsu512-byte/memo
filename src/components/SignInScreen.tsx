import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const HERO_IMAGE = '/src/assets/images/signin_journal_desk_1798180214575.jpg';

export function SignInScreen() {
  const { signInWithGoogle, signingIn, authError } = useAuth();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F8FA] grid lg:grid-cols-12 items-stretch">
      <section className="lg:col-span-6 flex flex-col justify-between px-8 py-10 md:px-14 lg:px-20 lg:py-14 bg-white lg:border-r border-[#E5E7EB]">
        <div>
          <span className="text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap">
            인연수첩
          </span>
        </div>

        <div className="max-w-md py-12 lg:py-0">
          <h1
            className="text-3xl md:text-[2.5rem] font-bold tracking-tight text-[#111827] leading-[1.22]"
            style={{ textWrap: 'balance' }}
          >
            소중한 사람과의 기억을
            <br />
            차분하게 남겨두는 기록장
          </h1>
          <p className="mt-5 text-[15px] text-[#475569] leading-[1.7]">
            이름과 연락처, 생년월일부터 처음 만난 날의 기억, 성격과 특징,
            주고받았던 마음, 앞으로 개선할 점과 함께 하고 싶은 일까지 한곳에
            정리하고 관리할 수 있습니다.
          </p>

          <dl className="mt-9 border-t border-[#E5E7EB] divide-y divide-[#E5E7EB] text-sm">
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <dt className="font-medium text-[#111827] shrink-0">인물 프로필</dt>
              <dd className="text-[#64748B] text-right">
                연락처 · 주소 · 생일(양력/음력) · 만난 날
              </dd>
            </div>
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <dt className="font-medium text-[#111827] shrink-0">기억과 성격</dt>
              <dd className="text-[#64748B] text-right">
                특정 기억할 것 · 캐릭터 특징 · 키워드
              </dd>
            </div>
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <dt className="font-medium text-[#111827] shrink-0">관계 타임라인</dt>
              <dd className="text-[#64748B] text-right">
                주고받은 내역 · 개선할 부분 · 함께할 계획
              </dd>
            </div>
          </dl>

          <div className="mt-9">
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#1E293B] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              {signingIn ? '로그인 중...' : 'Google 계정으로 시작하기'}
            </button>
            {authError && (
              <p className="mt-3 text-sm text-[#B91C1C]" role="alert">
                {authError}
              </p>
            )}
            <p className="mt-3 text-xs text-[#64748B]">
              입력한 모든 개인 기록은 본인 계정에서만 열람하고 수정할 수 있습니다.
            </p>
          </div>
        </div>

        <footer className="text-xs text-[#64748B]">
          인연수첩 · 개인 관계 기록
        </footer>
      </section>

      <section className="hidden lg:block lg:col-span-6 relative overflow-hidden bg-[#DCE1E5]">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="린넨 노트와 만년필, 찻잔이 놓인 차분한 책상 풍경"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#E2E8F0] to-[#CBD5E1] text-[#334155]">
            <span className="text-2xl font-semibold tracking-tight">인연수첩</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/65 via-[#0F172A]/10 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 text-white max-w-md">
          <p className="text-lg font-medium leading-relaxed">
            “오래가는 관계는 사소한 기억을 놓치지 않는 마음에서 시작됩니다.”
          </p>
          <p className="mt-2 text-xs text-white/80">
            좋아하는 것, 나눈 이야기, 다음에 함께하고 싶은 순간을 차곡차곡 기록해 보세요.
          </p>
        </div>
      </section>
    </div>
  );
}
