import { Button } from '@/components/ui/button';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const pairDelay=3000;
function PortfolioPair({before,after,alt}) {
    const card=useRef(null);
    const [second,setSecond]=useState(false),[paused,setPaused]=useState(false),[hovered,setHovered]=useState(false);
    const [visible,setVisible]=useState(false),[reduced,setReduced]=useState(false),[tabVisible,setTabVisible]=useState(true);
    const [ready,setReady]=useState({}),[broken,setBroken]=useState({});
    useEffect(()=>{
        const query=window.matchMedia?.('(prefers-reduced-motion: reduce)');
        const update=()=>setReduced(Boolean(query?.matches));
        update();query?.addEventListener?.('change',update);
        const onVisibility=()=>setTabVisible(document.visibilityState!=='hidden');
        onVisibility();document.addEventListener('visibilitychange',onVisibility);
        let observer;
        if(typeof IntersectionObserver==='function'){
            observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{threshold:.25});
            if(card.current)observer.observe(card.current);
        }else setVisible(true);
        return ()=>{query?.removeEventListener?.('change',update);document.removeEventListener('visibilitychange',onVisibility);observer?.disconnect();};
    },[]);
    const canCompare=!broken.before&&!broken.after;
    const effectiveSecond=broken.before||(!broken.after&&second);
    const auto=canCompare&&visible&&tabVisible&&ready.before&&ready.after&&!reduced&&!paused&&!hovered;
    useEffect(()=>{
        if(!auto)return;
        const timer=window.setTimeout(()=>setSecond(value=>!value),pairDelay);
        return ()=>clearTimeout(timer);
    },[auto,second]);
    function loaded(key,image){if(image.complete&&image.naturalWidth>0)setReady(value=>value[key]?value:{...value,[key]:true});}
    return <div className="portfolio-pair" ref={card} onMouseEnter={()=>setHovered(true)} onMouseLeave={()=>setHovered(false)} onFocusCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget)&&event.target.matches(':focus-visible'))setPaused(true);}}>
        {broken.before&&broken.after?<p className="portfolio-image-unavailable">Fotos indisponíveis</p>:<>
            {!broken.before&&<img ref={image=>{if(image)loaded('before',image);}} className={!effectiveSecond?'active':''} src={before} alt={`Antes: ${alt}`} aria-hidden={effectiveSecond} loading="lazy" onLoad={e=>loaded('before',e.currentTarget)} onError={()=>setBroken(value=>({...value,before:true}))}/>}
            {!broken.after&&<img ref={image=>{if(image)loaded('after',image);}} className={effectiveSecond?'active':''} src={after} alt={`Depois: ${alt}`} aria-hidden={!effectiveSecond} loading="lazy" onLoad={e=>loaded('after',e.currentTarget)} onError={()=>setBroken(value=>({...value,after:true}))}/>}
            <div className="portfolio-pair-bar">
                <span className="portfolio-pair-label" aria-live={paused||reduced?'polite':'off'}>{effectiveSecond?'Depois':'Antes'}</span>
                {canCompare&&<div className="portfolio-pair-buttons">
                    <Button type="button" disabled={!ready.before||!ready.after} onClick={()=>{setPaused(true);setSecond(value=>!value);}}>{effectiveSecond?'Ver antes':'Ver depois'}</Button>
                    {!reduced&&<Button type="button" onClick={()=>setPaused(value=>!value)}>{paused?'Animar':'Pausar'}</Button>}
                </div>}
            </div>
        </>}
    </div>;
}
export default function PortfolioCarousel({ items, label = 'Fotos dos serviços realizados' }) {
    const track = useRef(null);
    function move(direction) {
        track.current?.scrollBy({left:direction*track.current.clientWidth*.8,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
    }
    return <div className="portfolio-carousel">
        <div className="portfolio-controls"><Button type="button" aria-label="Ver fotos anteriores" onClick={()=>move(-1)}><ChevronLeft size={23}/></Button><Button type="button" aria-label="Ver próximas fotos" onClick={()=>move(1)}><ChevronRight size={23}/></Button></div>
        <div className="portfolio-track" ref={track} tabIndex={0} aria-label={label}>{items.map((item,index)=>{
            const src=item.image_url||item.image, caption=item.title||'', alt=item.alt_text||(caption?`${label} — ${caption}`:label);
            const pair=item.image_mode==='pair'&&item.before_url&&item.after_url;
            return <figure key={item.id||`${src}-${index}`}>{pair?<PortfolioPair key={`${item.before_url}|${item.after_url}`} before={item.before_url} after={item.after_url} alt={alt}/>:src?<img src={src} alt={alt} loading="lazy"/>:<p className="portfolio-image-unavailable">Foto indisponível</p>}{caption&&<figcaption>{caption}</figcaption>}</figure>;
        })}</div>
    </div>;
}
