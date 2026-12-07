'use client';
import { createContext, useContext } from 'react';
import { defaultBrand } from '@/imported/lib/brand';
const Context = createContext({ brand: defaultBrand, modules: ['agenda', 'chat', 'portfolio'], plan: 'agenda', demoTheme: /** @type {string|null} */ (null) });
export function SiteProvider({ brand, modules, plan = 'agenda', demoTheme = /** @type {string|null} */ (null), children }) { return <Context.Provider value={{ brand, modules, plan, demoTheme }}>{children}</Context.Provider>; }
export const useSite = () => useContext(Context);
export default function BrandLogo({ hero = false, compact = false }) { const { brand, demoTheme } = useSite(); if(demoTheme&&!hero)return <span className="demo-brand"><img src={brand.logo} alt="" width={40} height={40}/><span>{brand.name}<small>{brand.tagline}</small></span></span>; const src = hero ? brand.heroLogo : brand.logo; return src ? <img src={src} alt={`${brand.name} — ${brand.tagline}`} className={hero ? "installation-hero-logo" : "installation-header-logo"} width={hero ? 768 : compact ? 176 : 1920} height={hero ? 768 : compact ? 44 : 640} style={compact ? { maxWidth: '100%', objectFit: 'contain', objectPosition: 'center' } : undefined}/> : <span className="brand-word">{brand.name}<small>{brand.tagline}</small></span>; }
