import { MessageCircle } from 'lucide-react';
import BookingForm from '@/imported/app/agendar/booking-form';
import { useSite } from '@/imported/app/site-context';
export default function ProHome({ site, returnPath, requested = {} }) {
    const { brand } = useSite();
    if (!site) return <main className="booking-page pro-page"><div className="wrap booking-layout"><div><p className="eyebrow">PROFISSIONAL</p><h1>Página indisponível</h1><p>Esta página ainda não está ativa. <a href="/">Conheça o {brand.name}</a>.</p></div></div></main>;
    const { professional: pro, services } = site;
    return <main className="booking-page pro-page">
      <header className="mini-header wrap client-topbar"><a href={returnPath} className="pro-brand">{pro.name}</a><nav aria-label="Navegação"><a href="#agendar">Agendar</a><a href="/cliente">Meus horários</a></nav></header>
      <div className="wrap booking-layout">
        <div>
          <p className="eyebrow">PROFISSIONAL · {brand.name.toUpperCase()}</p>
          <h1>{pro.name}</h1>
          {pro.bio ? <p className="pro-bio">{pro.bio}</p> : null}
          {brand.address ? <p className="muted">{brand.address}</p> : null}
          {pro.whatsapp ? <a className="button outline pro-whatsapp" href={`https://wa.me/${pro.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden="true"/>Falar no WhatsApp</a> : null}
        </div>
        <div id="agendar">{services.length ? <BookingForm initialServices={services} servicesPath={`/api/services?pro=${encodeURIComponent(pro.slug)}`} returnPath={returnPath} inPersonOnly requestedService={requested.service} requestedDate={requested.date} requestedTime={requested.time} googleId="managed"/> : <p className="muted">Nenhum serviço disponível para agendamento no momento.</p>}</div>
      </div>
    </main>;
}
