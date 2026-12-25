import { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMessage = '화면을 불러오는 중 문제가 발생했습니다.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('permission') || parsed.error?.includes('insufficient')) {
        displayMessage = '데이터 접근 권한을 확인해 주세요. 다시 로그인한 후 시도해 보시기 바랍니다.';
      } else if (parsed.error?.toLowerCase().includes('quota')) {
        displayMessage = '오늘의 무료 데이터베이스 사용 한도를 초과했습니다. 내일 다시 이용해 주세요.';
      }
    } catch {
      // keep default Korean message
    }
    return { hasError: true, message: displayMessage };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F8FA] px-6">
          <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-lg p-8 text-center">
            <h1 className="text-lg font-semibold text-[#111827]">일시적인 오류가 발생했습니다</h1>
            <p className="mt-2 text-sm text-[#4B5563] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E293B] rounded-md hover:bg-[#0F172A] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              새로고침
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
