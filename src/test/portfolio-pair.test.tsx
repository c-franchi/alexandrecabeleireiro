import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import PortfolioPanel from '@/imported/app/admin/portfolio-panel';
import PortfolioCarousel from '@/imported/app/portfolio-carousel';
import {parsePortfolioMedia, planPortfolioMedia, portfolioImageUrls, savePortfolioMedia} from '@/lib/portfolio-media.server';

const {api}=vi.hoisted(()=>({api:vi.fn()}));
vi.mock('@/imported/api-client',()=>({apiFetch:api}));
const one={id:'test-work',title:'Corte em camadas',category:'Corte',alt_text:'Cabelo em camadas',sort_order:0,active:1,image_mode:'single',image_url:'/single.jpg'};
const pair={...one,id:'pair-work',image_mode:'pair',before_url:'/before.jpg',after_url:'/after.jpg',image_url:'/after.jpg'};
const before={type:'image/png',base64:'iVBORw0KGgo='};
const after={type:'image/jpeg',base64:'/9j/2Q=='};
beforeEach(()=>{api.mockReset();});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

it('preserves the existing path for single photos and requires a complete, ordered pair',async()=>{
 expect(parsePortfolioMedia('source/current.jpg')).toEqual({mode:'single',single:'source/current.jpg'});
 expect(planPortfolioMedia({},'source/current.jpg')).toBeNull();
 expect(()=>planPortfolioMedia({image_mode:'pair',before})).toThrow('Selecione as duas imagens');
 expect(()=>planPortfolioMedia({image_mode:'pair',before,after:{type:'image/svg+xml',base64:'suspicious'}})).toThrow('JPG, PNG ou WebP');
 const added:string[]=[];
 const upload=vi.fn(async (file:{type:string})=>file===before?'source/new-before.png':'source/new-after.jpg');
 const record=await savePortfolioMedia(planPortfolioMedia({image_mode:'pair',before},'source/current.jpg'),upload,added);
 expect(added).toEqual(['source/new-before.png']);
 expect(upload).toHaveBeenCalledTimes(1);
 expect(parsePortfolioMedia(record)).toEqual({mode:'pair',before:'source/new-before.png',after:'source/current.jpg'});
 expect(await savePortfolioMedia(planPortfolioMedia({image_mode:'single'},record),upload,added)).toBe('source/current.jpg');
 const sign=vi.fn(async (key:string)=>'/signed/'+key);
 const projected=await portfolioImageUrls(record,sign);
 expect(projected).toEqual({image_mode:'pair',before_url:'/signed/source/new-before.png',after_url:'/signed/source/current.jpg',image_url:'/signed/source/current.jpg'});
 expect(await portfolioImageUrls(record,async (key:string)=>key.includes('before')?null:'/fallback-after.jpg')).toMatchObject({image_url:'/fallback-after.jpg',before_url:null});
});

it('lets the professional opt in and saves Antes and Depois as separate uploads',async()=>{
 api.mockImplementation(async (path:string,options?:{method?:string})=>Response.json(options?.method?{ok:true}:path.endsWith('/services')?[{name:'Corte',active:1}]:[]));
 render(<PortfolioPanel/>);
 fireEvent.change(screen.getByLabelText('Título'),{target:{value:'Transformação'}});
 fireEvent.change(screen.getByLabelText('Categoria'),{target:{value:await screen.findByRole('option',{name:'Corte'}).then(o=>o.getAttribute('value')||o.textContent)}});
 expect(screen.getByLabelText('Foto simples')).toBeInTheDocument();
 fireEvent.click(screen.getByLabelText('Antes e depois'));
 const a=new File(['png'],'antes.png',{type:'image/png'}),b=new File(['jpg'],'depois.jpg',{type:'image/jpeg'});
 fireEvent.change(screen.getByLabelText('Foto de Antes'),{target:{files:[a]}});
 fireEvent.change(screen.getByLabelText('Foto de Depois'),{target:{files:[b]}});
 fireEvent.submit(screen.getByRole('button',{name:'Adicionar trabalho'}).closest('form')!);
 expect(await screen.findByText('Trabalho salvo.')).toBeVisible();
 const [,options]=api.mock.calls.find(([,options])=>options?.method==='POST')!;
 const form=options.body as FormData;
 expect(form.get('image_mode')).toBe('pair');
 expect(form.get('before')).toBe(a);
 expect(form.get('after')).toBe(b);
});

it('can turn an existing single photo into Depois without uploading it again',async()=>{
 api.mockImplementation(async (path:string,options?:{method?:string})=>Response.json(options?.method?{ok:true}:path.endsWith('/services')?[{name:'Corte',active:1}]:[one]));
 render(<PortfolioPanel/>);
 fireEvent.click(await screen.findByRole('button',{name:'Editar'}));
 fireEvent.click(screen.getByLabelText('Antes e depois'));
 expect(screen.getByText('A foto atual será mantida como Depois se você não escolher outra.')).toBeVisible();
 fireEvent.change(screen.getByLabelText('Foto de Antes'),{target:{files:[new File(['test'],'antes.png',{type:'image/png'})]}});
 fireEvent.submit(screen.getByRole('button',{name:'Salvar alterações'}).closest('form')!);
 expect(await screen.findByText('Trabalho salvo.')).toBeVisible();
 const [,options]=api.mock.calls.find(([,options])=>options?.method==='PATCH')!;
 const form=options.body as FormData;
 expect(form.get('id')).toBe(one.id);
 expect(form.has('after')).toBe(false);
});
function renderCarousel(reduce=false){
 vi.useFakeTimers();
 vi.stubGlobal('matchMedia',vi.fn(()=>({matches:reduce,addEventListener:vi.fn(),removeEventListener:vi.fn()})));
 vi.stubGlobal('IntersectionObserver',undefined);
 const view=render(<PortfolioCarousel items={[one,pair]}/>);
 const carousel=screen.getByLabelText('Fotos dos serviços realizados');
 const beforeImg=within(carousel).getByAltText('Antes: Cabelo em camadas');
 const afterImg=within(carousel).getByAltText('Depois: Cabelo em camadas');
 for(const image of [beforeImg,afterImg]){
    Object.defineProperties(image,{complete:{value:true},naturalWidth:{value:240}});
    fireEvent.load(image);
 }
 return {view,beforeImg,afterImg};
}
it('keeps singles and alternates the pair after three seconds with a working pause',()=>{
 const {beforeImg,afterImg}=renderCarousel();
 expect(screen.getByAltText('Cabelo em camadas')).toHaveAttribute('src','/single.jpg');
 expect(beforeImg).toHaveAttribute('aria-hidden','false');
 act(()=>vi.advanceTimersByTime(3000));
 expect(afterImg).toHaveAttribute('aria-hidden','false');
 fireEvent.click(screen.getByRole('button',{name:'Pausar'}));
 act(()=>vi.advanceTimersByTime(10000));
 expect(afterImg).toHaveAttribute('aria-hidden','false');
 fireEvent.click(screen.getByRole('button',{name:'Ver antes'}));
 expect(beforeImg).toHaveAttribute('aria-hidden','false');
});
it('does not auto-animate when reduced motion is enabled and lets the visitor switch manually',()=>{
 const {beforeImg,afterImg}=renderCarousel(true);
 act(()=>vi.advanceTimersByTime(10000));
 expect(beforeImg).toHaveAttribute('aria-hidden','false');
 expect(screen.queryByRole('button',{name:'Pausar'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Ver depois'}));
 expect(afterImg).toHaveAttribute('aria-hidden','false');
});
