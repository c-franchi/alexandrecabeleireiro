import { Button } from '@/components/ui/button';
'use client';
import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
export default function PortfolioCarousel({ items }) {
    const track = useRef(null);
    function move(direction) { track.current?.scrollBy({ left: direction * track.current.clientWidth * .8, behavior: 'smooth' }); }
    return <div className="portfolio-carousel"><div className="portfolio-controls"><Button type="button" aria-label="Ver trabalhos anteriores" onClick={() => move(-1)}><ChevronLeft size={23}/></Button><Button type="button" aria-label="Ver próximos trabalhos" onClick={() => move(1)}><ChevronRight size={23}/></Button></div><div className="portfolio-track" ref={track} tabIndex={0} aria-label="Fotos dos serviços realizados">{items.map(item => <figure key={item.id}><img src={`/api/portfolio/${item.id}`} alt={item.alt_text} loading="lazy"/><figcaption>{item.title}</figcaption></figure>)}</div></div>;
}
