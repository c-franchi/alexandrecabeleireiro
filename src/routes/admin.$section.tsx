import {createFileRoute} from '@tanstack/react-router';
import {salonHead} from '@/lib/page-head';
import {sectionTitle} from '@/imported/lib/admin-nav';
import Admin from '@/imported/app/admin/content';
export const Route=createFileRoute('/admin/$section')({staticData: { sitemap: false },head:({params})=>salonHead(`Gestão — ${sectionTitle(params.section)}`,'Painel privado de agenda, serviços, loja e atendimento.'),component:Page});
function Page(){const {section}=Route.useParams();return <Admin section={section}/>;}
