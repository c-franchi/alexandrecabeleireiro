import { Button } from '@/components/ui/button';
'use client';
import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
export default function PortfolioCarousel({ items, label = 'Fotos dos serviços realizados' }) {
    const track = useRef(null);
    function move(direction) { track.current?.scrollBy({ left: direction * track.current.clientWidth * .8, behavior: 'smooth' }); }
    return <div className="portfolio-carousel"><div className="portfolio-controls"><Button type="button" aria-label="Ver fotos anteriores" onClick={() => move(-1)}><ChevronLeft size={23}/></Button><Button type="button" aria-label="Ver próximas fotos" onClick={() => move(1)}><ChevronRight size={23}/></Button></div><div className="portfolio-track" ref={track} tabIndex={0} aria-label={label}>{items.map((item, index) => { const src = item.image_url || item.image; const caption = item.title || ''; const alt = item.alt_text || (caption ? `${label} — ${caption}` : label); return <figure key={item.id || `${src}-${index}`}><img src={src} alt={alt} loading="lazy"/>{caption && <figcaption>{caption}</figcaption>}</figure>; })}</div></div>;
}
