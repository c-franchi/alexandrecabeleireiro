import {createFileRoute} from '@tanstack/react-router';
import {salonHead} from '@/lib/page-head';
import Terms from '@/imported/app/termos-de-servico/content';
export const Route=createFileRoute('/termos-de-servico')({staticData: { sitemap: true },head:()=>salonHead('Termos de Serviço','Condições de uso da agenda, atendimento e loja.'),component:Terms});
