import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery,useQuery} from '@tanstack/react-query';
import {siteQuery} from '@/lib/salon-queries';
import {salonHead} from '@/lib/page-head';
import {supabase} from '@/integrations/supabase/client';
import SiteHeader from '@/imported/app/site-header';
import Storefront from '@/imported/app/loja/storefront';
export const Route=createFileRoute('/loja')({staticData: { sitemap: true },head:()=>salonHead('Loja de produtos','Produtos para cuidar do seu estilo. Compre e retire presencialmente no estabelecimento.'),loader:({context})=>context.queryClient.ensureQueryData(siteQuery),component:StorePage});
function StorePage(){const {data}=useSuspenseQuery(siteQuery);const user=useQuery({queryKey:['salon-user'],queryFn:async()=>{const {data}=await supabase.auth.getUser();return data.user;}});return <div className="site-shell"><SiteHeader/><Storefront products={data.products} signedIn={Boolean(user.data)} initialName={user.data?.user_metadata['name']||''} initialEmail={user.data?.email||''}/><footer className="site-footer"><div className="wrap footer-inner"><span>{data.brand.name} · {data.brand.tagline}</span><a href="/">Voltar à página inicial</a><a className="footer-credit" href="https://fllifranchi.com" target="_blank" rel="noreferrer">Desenvolvido por <strong>F.LLI FRANCHI</strong></a></div></footer></div>;}
