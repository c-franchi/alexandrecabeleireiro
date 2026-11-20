import { isTheme } from './themes';
const KEY = 'agendaai-demo-theme';
// Reads ?tema= (or the session copy) so prospects can preview a theme without saving anything.
export function readDemoTheme() {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('tema');
  if (param === 'padrao') { sessionStorage.removeItem(KEY); return null; }
  if (isTheme(param)) { sessionStorage.setItem(KEY, param); return param; }
  const saved = sessionStorage.getItem(KEY);
  return isTheme(saved) ? saved : null;
}
