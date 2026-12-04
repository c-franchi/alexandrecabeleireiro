'use client';
import BrandLogo, { useSite } from '@/imported/app/site-context';
/* eslint-disable @next/next/no-html-link-for-pages -- Native links keep site navigation reliable inside installed PWAs. */
import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { isAlexandreBrand } from '@/imported/lib/brand';
export default function SiteHeader() {
    const { brand, modules, demoTheme } = useSite();
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => { const update = () => setScrolled(window.scrollY > 24); update(); window.addEventListener('scroll', update, { passive: true }); return () => window.removeEventListener('scroll', update); }, []);
    const closeMenuOnSelection = (event) => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (event.target.closest('a[href]')) event.currentTarget.open = false;
    };
    return <header className={`topbar${scrolled ? ' is-scrolled' : ''}`}><div className="wrap nav"><a className="brand nav-logo" href="/" aria-label="Início"><BrandLogo /></a><nav aria-label="Navegação principal"><a href="/#servicos">Serviços</a><a href="/#exemplos">Exemplos</a><a href="/#sobre">Sobre</a>{modules.includes('loja') && <a href="/loja">Loja</a>}<a href="/cliente">Área do cliente</a><a href={demoTheme ? `/admin/dashboard?tema=${demoTheme}` : '/admin/agendar'}>{demoTheme ? 'Painel demonstrativo' : 'Área de gestão'}</a><a className="pill" href="/agendar">Agendar horário</a></nav><details className="mobile-menu" onClick={!demoTheme && isAlexandreBrand(brand) ? closeMenuOnSelection : undefined}><summary aria-label="Menu de navegação"><Menu size={25}/></summary><div><a href="/#servicos">Serviços</a><a href="/#exemplos">Exemplos</a><a href="/#sobre">Sobre</a>{modules.includes('loja') && <a href="/loja">Loja de produtos</a>}<a href="/cliente">Área do cliente</a><a href={demoTheme ? `/admin/dashboard?tema=${demoTheme}` : '/admin/agendar'}>{demoTheme ? 'Painel demonstrativo' : 'Área de gestão'}</a><a href="/agendar">Agendar horário</a></div></details></div></header>;
}
