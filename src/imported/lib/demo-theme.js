import { isTheme, themes } from './themes';
import demoImages from '../config/demo-service-images.json';
const HOSTS = { barber: 'barber', barbearia: 'barber', estetica: 'estetica', pet: 'petshop', petshop: 'petshop', saude: 'saude', pilates: 'saude', geral: 'geral' };
export function themeFromHost(host) { const sub = String(host || '').toLowerCase().split('.')[0]; return HOSTS[sub] || null; }
export const demoServices = (theme) => (themes[theme]?.samples || []).map((s, i) => ({ ...s, id: `demo-${i}`, image: demoImages[`${theme}-${i}`] || '', active: true, allow_in_person_payment: true }));
const KEY = 'agendaai-demo-theme';
// Reads ?tema= (or the session copy) so prospects can preview a theme without saving anything.
export function readDemoTheme() {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('tema');
  if (param === 'padrao') { sessionStorage.removeItem(KEY); return null; }
  if (isTheme(param)) { sessionStorage.setItem(KEY, param); return param; }
  const saved = sessionStorage.getItem(KEY);
  if (isTheme(saved)) return saved;
  return themeFromHost(window.location.hostname);
}
// Server-safe theme detection: reads ?tema= straight from the route's search string so the
// very first render (including the server-rendered HTML) is already in the right theme.
export function demoThemeFromSearch(searchStr) {
  if (typeof window !== 'undefined') return readDemoTheme();
  const param = new URLSearchParams(String(searchStr || '')).get('tema');
  if (param === 'padrao') return null;
  return isTheme(param) ? param : null;
}

// Fake availability for demo sites: nothing is read from or written to the database.
const seed = (str) => { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export function demoOpenDates(month, today) { const days = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate(), out = []; for (let d = 1; d <= days; d++) { const at = `${month}-${String(d).padStart(2, '0')}`; if (at <= today) continue; const wd = new Date(`${at}T12:00:00Z`).getUTCDay(); if (wd === 0 || seed(at) % 9 === 0) continue; out.push(at); } return out; }
export function demoTimes(date) { const wd = new Date(`${date}T12:00:00Z`).getUTCDay(), end = wd === 6 ? 13 : 18, out = []; for (let h = 9; h < end; h++) for (const m of ['00', '30']) { const t = `${String(h).padStart(2, '0')}:${m}`; if (seed(date + t) % 3 !== 0) out.push(t); } return out; }
