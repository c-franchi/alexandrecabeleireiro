import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Native document navigation avoids inert SPA transitions in the installed Android app. */
import BrandLogo from '@/imported/app/site-context';
import { useEffect, useState } from 'react';
import { Menu, X, ExternalLink, LogOut, Lock } from 'lucide-react';
import { adminItems, sectionTitle } from '@/imported/lib/admin-nav';
import { adminIcons } from '@/imported/lib/admin-icons';
import NotificationCenter from './notification-center';
import { unsubscribePush } from '@/imported/app/unsubscribe-push';
const items = adminItems.map(item => ({ ...item, icon: adminIcons[item.slug] }));
export default function AdminShell({ section, children, lockedSections = [], isPlatformAdmin = false }) {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const escape = event => { if (event.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', escape);
        return () => window.removeEventListener('keydown', escape);
    }, []);
    async function signOut() { await unsubscribePush(); await fetch('/api/auth/logout', { method: 'POST' }); window.location.assign('/admin/agendar'); }
    return <div className="admin-shell">
    <div className={`admin-mobile-bar ${open ? 'menu-open' : ''}`}>
      <a className="admin-brand-logo" href="/admin/agendar" aria-label="Painel administrativo"><BrandLogo /></a>
      <Button type="button" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? <X size={26}/> : <Menu size={26}/>}</Button>
    </div>
    <aside id="admin-navigation" className={`admin-sidebar ${open ? 'is-open' : ''}`}>
      <a className="admin-logo" href="/admin/agendar" aria-label="Início da gestão"><BrandLogo /><span>PAINEL ADMINISTRATIVO</span></a>
      <nav aria-label="Menu administrativo">{items.filter(item => item.slug !== 'inicio' || isPlatformAdmin).map(item => { const Icon = item.icon, locked = lockedSections.includes(item.slug); return <a key={item.slug} href={`/admin/${item.slug}`} className={locked ? 'is-locked' : undefined} aria-current={section === item.slug ? 'page' : undefined}><Icon size={19}/>{item.label}{locked && <Lock size={15} className="nav-lock" aria-label="Fora do plano"/>}</a>; })}</nav>
      <div className="admin-side-bottom"><a href="/" className="admin-visit"><ExternalLink size={19}/>Ver site</a><Button type="button" onClick={() => void signOut()}><LogOut size={19}/>Sair</Button></div>
    </aside>
    <main className="admin-main"><div className="admin-heading"><div><p className="eyebrow">GESTÃO DO SITE</p><h1>{sectionTitle(section)}</h1></div><div className="admin-heading-actions"><NotificationCenter isPlatformAdmin={isPlatformAdmin} /><a className="button outline admin-open-site" href="/">Ver site <ExternalLink size={17}/></a></div></div>{children}</main>
  </div>;
}
