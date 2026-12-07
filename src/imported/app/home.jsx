import { useSuspenseQuery } from '@tanstack/react-query';
import { siteQuery } from '@/lib/salon-queries';
import { useSite } from '@/imported/app/site-context';
import BrandLogo from '@/imported/app/site-context';
import { ArrowRight, Award, CalendarDays, Clock3, ShoppingBag, UsersRound, Instagram, Facebook, MessageCircle, MapPin, ShieldCheck, FileText } from 'lucide-react';
import { durationLabel, servicePriceLabel } from '@/imported/lib/booking';
import ServiceThumbnail from '@/imported/app/service-thumbnail';
import PortfolioCarousel from '@/imported/app/portfolio-carousel';
import AlexandrePix from '@/imported/app/alexandre-pix';
import SiteHeader, { HomeSectionLink } from '@/imported/app/site-header';
import Link from '@/imported/link';
import { canUse } from '@/imported/lib/plans';
import { heroFor } from '@/imported/lib/themes';
import { demoServices } from '@/imported/lib/demo-theme';
import { Button } from '@/components/ui/button';
import masculineExample from '@/assets/examples/corte-masculino.webp.asset.json';
import blowoutExample from '@/assets/examples/corte-escova.webp.asset.json';
import highlightsExample from '@/assets/examples/luzes.webp.asset.json';
import brushExample from '@/assets/examples/escova.webp.asset.json';
import straighteningExample from '@/assets/examples/progressiva.webp.asset.json';
const personalizedExamples = [
    { image: masculineExample.url, title: 'Corte Masculino' },
    { image: blowoutExample.url, title: 'Corte e Escova' },
    { image: highlightsExample.url, title: 'Luzes' },
    { image: brushExample.url, title: 'Escova' },
    { image: straighteningExample.url, title: 'Progressiva' },
];
const placeholderExamples = ['Estação de atendimento', 'Ambiente acolhedor', 'Produtos selecionados'];
export default function Home() {
    const { data } = useSuspenseQuery(siteQuery);
    const { brand, demoTheme } = useSite();
    const works = demoTheme ? demoServices(demoTheme).slice(0, 5).map(s => ({ image: s.image, title: s.name })) : brand.examples.every(example => placeholderExamples.includes(example.title)) ? personalizedExamples : brand.examples.map(example => { const index = placeholderExamples.indexOf(example.title); return index >= 0 ? personalizedExamples[index] : example; }), services = demoTheme ? demoServices(demoTheme) : data.services, products = data.products, portfolio = data.portfolio, profile = brand, hasStore = canUse(data.plan, 'loja');
    return <div className={`site-shell${!demoTheme ? ' installation-home' : ''}`}>
    <SiteHeader />
    <main>
      <section className="hero"><div className="hero-photo" style={{ backgroundImage: `url("${heroFor(brand)}")` }}/><div className="hero-shade"/><div className="wrap hero-content"><p className="eyebrow">SEU ESTILO, EM BOAS MÃOS</p>{demoTheme ? <h1 className="hero-logo"><BrandLogo hero/></h1> : <h1>{brand.name}</h1>}<div className="hero-highlights">{profile.yearsExperience > 0 && <span><Award /> {profile.yearsExperience} anos de experiência</span>}<span><UsersRound /> {brand.tagline}</span><span><CalendarDays /> Escolha seu horário pela agenda</span></div><div className="hero-actions"><a className="button" href={demoTheme ? `/agendar?tema=${demoTheme}` : "/agendar"}><CalendarDays size={21}/> Agendar horário <ArrowRight size={19}/></a>{demoTheme ? <Button asChild className="button secondary"><a href={`/admin/dashboard?tema=${demoTheme}`}><UsersRound size={19}/>Conhecer painel de gestão</a></Button> : <HomeSectionLink className="button secondary" section="servicos">Ver serviços</HomeSectionLink>}</div></div></section>
      <section className="section wrap" id="servicos"><div className="section-head"><p className="eyebrow">ESCOLHA O SEU CUIDADO</p><h2>Serviços</h2><p>Confira os valores e reserve o melhor horário.</p></div>{services.length ? <div className="service-grid">{services.map(s => <a className="service-card" key={s.id} href={`/agendar?service=${encodeURIComponent(s.id)}${demoTheme ? `&tema=${demoTheme}` : ''}`} aria-label={`Agendar ${s.name}`}><ServiceThumbnail icon={s.icon} name={s.name} image={s.image}/><div className="service-details"><h3>{s.name}</h3>{s.description && <p>{s.description}</p>}<div className="service-meta"><span><Clock3 size={17}/> {durationLabel(s.duration_min)}</span><strong>{servicePriceLabel(s)}</strong></div></div><span className="service-link" aria-hidden="true"><ArrowRight size={22}/></span></a>)}</div> : <div className="empty">Os serviços e horários estão sendo preparados. Volte em breve.</div>}</section>
      {hasStore && <section className="section works home-products" id="produtos"><div className="wrap"><div className="section-head"><p className="eyebrow">LOJA DO PROFISSIONAL</p><h2>Produtos para cuidar do seu estilo</h2><p>Compre sem precisar agendar um serviço e retire presencialmente no estabelecimento.</p></div>{products.length ? <div className="home-product-grid">{products.map(product => {
          const image = product.image_urls?.[0] || product.image_url;
          return <a className="home-product-card" key={product.id} href="/loja">{image ? <img src={image} alt={product.name} loading="lazy"/> : <span className="home-product-placeholder"><ShoppingBag size={30}/></span>}<span className="home-product-copy"><strong>{product.name}</strong><span>{(product.price_cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span><small>{product.stock > 0 ? 'Disponível para retirada' : product.allow_preorder ? 'Encomenda disponível' : 'Consulte disponibilidade'}</small></span><ArrowRight size={20}/></a>;
        })}</div> : <div className="home-store-empty"><ShoppingBag size={21}/><span>Em breve, produtos selecionados para você.</span></div>}<a className="button home-store-cta" href="/loja">Ver todos os produtos <ArrowRight size={18}/></a></div></section>}
      {works.length > 0 && <section className="works section" id="exemplos"><div className="wrap"><div className="section-head"><p className="eyebrow">INSPIRE-SE</p><h2>Exemplos de serviços</h2><p>Conheça estilos e possibilidades para o seu próximo atendimento.</p></div><PortfolioCarousel items={works} label="Exemplos de serviços"/></div></section>}
      <section className="section wrap" id="trabalhos"><div className="section-head"><p className="eyebrow">PORTFÓLIO</p><h2>Serviços realizados</h2></div>{portfolio.length ? <PortfolioCarousel items={portfolio}/> : <p className="muted">Fotos dos atendimentos realizados serão publicadas aqui em breve.</p>}</section>
      <section className="section wrap about" id="sobre"><div className="years">{profile.yearsExperience > 0 ? <><strong>{profile.yearsExperience}</strong><span>anos de experiência profissional</span></> : <><strong>Salão Lelo</strong><span>Centro de Araraquara</span></>}</div><div><p className="eyebrow">SOBRE O PROFISSIONAL</p><h2>Experiência que acompanha o seu estilo</h2><p>{profile.bio}</p>{brand.reviewUrl && <a className="button outline" href={brand.reviewUrl} target="_blank" rel="noreferrer">Avaliar no Google</a>}</div></section>
    </main><footer className="footer salon-footer"><div className="wrap"><div className="salon-footer-grid"><div className="salon-footer-brand">{!demoTheme && brand.heroLogo && <img className="installation-footer-logo" src={brand.heroLogo} alt={brand.name} width={180} height={180} loading="lazy"/>}<div><strong>{brand.name}</strong><p>{brand.tagline}</p></div></div><div className="salon-footer-contact"><h2>Visite o salão</h2>{brand.address && <p><MapPin size={19} aria-hidden="true"/><span>{brand.address}</span></p>}{brand.hours && <p><Clock3 size={19} aria-hidden="true"/><span>{brand.hours}</span></p>}<div className="salon-footer-socials">{brand.instagram && <a href={brand.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram"><Instagram size={21} aria-hidden="true"/></a>}{brand.facebook && <a href={brand.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook"><Facebook size={21} aria-hidden="true"/></a>}{brand.whatsapp && <a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer" className="salon-footer-whatsapp"><MessageCircle size={19} aria-hidden="true"/><span>Fale pelo WhatsApp</span></a>}</div></div><nav className="salon-footer-links" aria-label="Links do rodapé"><h2>Informações</h2><a href="/politica-de-privacidade"><ShieldCheck size={18} aria-hidden="true"/>Política de Privacidade</a><a href="/termos-de-servico"><FileText size={18} aria-hidden="true"/>Termos de Serviço</a>{!demoTheme && <Link href="/admin/agendar"><UsersRound size={18} aria-hidden="true"/>Área de gestão</Link>}</nav></div><AlexandrePix brand={brand} demoTheme={demoTheme} pix={data.salonPix}/><div className="salon-footer-bottom"><span>© {new Date().getFullYear()} {brand.name}</span><a className="footer-credit" href="https://fllifranchi.com" target="_blank" rel="noreferrer">Desenvolvido por <strong>F.LLI FRANCHI</strong></a></div></div></footer>
  </div>;
}
