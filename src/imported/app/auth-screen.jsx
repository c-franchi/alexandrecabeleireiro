import BrandLogo from './site-context';

export default function AuthScreen({ children, footer, view = 'account' }) {
  return <main className="salon-auth-frame" data-auth-view={view}>
    <div className="salon-auth-inner">
      <header className="salon-auth-header">
        <a className="salon-auth-brand" href="/" aria-label="Página inicial"><BrandLogo compact /></a>
      </header>
      <div className="salon-auth-content">{children}</div>
      {footer && <div className="salon-auth-footer">{footer}</div>}
    </div>
  </main>;
}
