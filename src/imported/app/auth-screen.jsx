import { useEffect, useLayoutEffect, useState } from 'react';
import BrandLogo from './site-context';
import SalonLoading from './agendar/salon-loading';
import { authViewportScale } from '@/imported/lib/pwa-auth-layout';

const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

function useAuthViewportScale() {
  const [scale, setScale] = useState(1);
  useBeforePaint(() => {
    const mode = window.matchMedia('(display-mode: standalone)');
    function measure() {
      // Screen width stays constant when the native keyboard shrinks the viewport.
      const screenWidth = window.screen.width;
      setScale(authViewportScale({
        standalone: mode.matches || Boolean(navigator.standalone),
        touch: navigator.maxTouchPoints > 0,
        screenWidth,
        layoutWidth: document.documentElement.clientWidth,
      }));
    }
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('pageshow', measure);
    mode.addEventListener?.('change', measure);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('pageshow', measure);
      mode.removeEventListener?.('change', measure);
    };
  }, []);
  return scale;
}

export function AuthLoading() {
  return <AuthScreen view="loading" busy><SalonLoading message="Carregando…" /></AuthScreen>;
}

export default function AuthScreen({ children, footer, view = 'account', busy = false }) {
  const scale = useAuthViewportScale();
  return <main className="salon-auth-frame" data-auth-view={view} style={scale === 1 ? undefined : { '--auth-layout-scale': scale }}>
    <div className="salon-auth-inner">
      {!busy && <header className="salon-auth-header">
        <a className="salon-auth-brand" href="/" aria-label="Página inicial"><BrandLogo compact /></a>
      </header>}
      <div className="salon-auth-content">{children}</div>
      {footer && <div className="salon-auth-footer">{footer}</div>}
    </div>
  </main>;
}
