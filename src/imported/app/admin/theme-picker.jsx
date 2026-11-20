import { themes, themeIds } from '@/imported/lib/themes';
export default function ThemePicker({ value, onChange }) {
    return <div className="theme-picker" role="radiogroup" aria-label="Tema do site">{themeIds.map(id => <button type="button" role="radio" aria-checked={value === id} key={id} className={`theme-option${value === id ? ' is-selected' : ''}`} onClick={() => onChange(id)}><span className="theme-swatch" data-theme={id} style={{ backgroundImage: `url("${themes[id].hero}")` }}/><strong>{themes[id].name}</strong><small>{themes[id].description}</small></button>)}</div>;
}
