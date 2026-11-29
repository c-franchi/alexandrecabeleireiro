import {createFileRoute} from '@tanstack/react-router';
import {useSuspenseQuery} from '@tanstack/react-query';
import {z} from 'zod';
import {siteQuery} from '@/lib/salon-queries';
import {currentProTarget,proSiteQuery,type ProTarget} from '@/lib/professional-queries';
import {salonHead,brandName} from '@/lib/page-head';
import Home from '@/imported/app/home';
import ProHome from '@/imported/app/profissional/pro-home';
import shareImage from '@/assets/alexandre-compartilhamento.jpg.asset.json';
const search=z.object({service:z.string().catch(''),date:z.string().catch(''),time:z.string().catch('')});
export const Route=createFileRoute('/')({
  staticData: { sitemap: true },
  validateSearch: search,
  loader: async ({context}) => {
    const pro=currentProTarget();
    await context.queryClient.ensureQueryData(siteQuery);
    if(pro) await context.queryClient.ensureQueryData(proSiteQuery(pro));
    return {pro};
  },
  head: ({loaderData}) => {
    const head=salonHead(`${brandName} — Agendamento online`,'Conheça os serviços do estabelecimento, escolha seu horário e cuide do seu estilo.');
    const url=new URL(shareImage.url,'https://alexandrecabeleireiro.com.br').href;
    return loaderData?.pro ? head : {...head,meta:[...head.meta,{property:'og:image',content:url},{name:'twitter:image',content:url},{property:'og:image:width',content:'1200'},{property:'og:image:height',content:'630'}]};
  },
  component: IndexPage,
});
function ProIndex({target}:{target:ProTarget}){const {data}=useSuspenseQuery(proSiteQuery(target));const requested=Route.useSearch();return <ProHome site={data} returnPath="/" requested={requested}/>;}
function IndexPage(){const {pro}=Route.useLoaderData();return pro?<ProIndex target={pro}/>:<Home/>;}
