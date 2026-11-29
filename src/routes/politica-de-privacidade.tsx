import {createFileRoute} from '@tanstack/react-router';
import {salonHead} from '@/lib/page-head';
import Privacy from '@/imported/app/politica-de-privacidade/content';
export const Route=createFileRoute('/politica-de-privacidade')({staticData: { sitemap: true },head:()=>salonHead('Política de Privacidade','Informações sobre o tratamento dos dados pessoais na agenda e loja do estabelecimento.'),component:Privacy});
