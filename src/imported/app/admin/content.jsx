import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {supabase} from '@/integrations/supabase/client';
import {protectedRequest} from '@/lib/salon.functions';
import BrandLogo from '@/imported/app/site-context';
import {adminSections} from '@/imported/lib/admin-nav';
import {useSite} from '@/imported/app/site-context';
import {canOpenSection,requiredPlanFor} from '@/imported/lib/plans';
import LockedSection from './locked-section';
import AccountAccess from '@/imported/app/cliente/account-access';
import AdminShell from './shell';
import AdminPanel from './panel';
import DemoAdmin from './demo-panel';
export default function AdminPage({section='agendar'}){const {demoTheme}=useSite();return demoTheme?<DemoAdmin section={section}/>:<RealAdmin section={section}/>;}
function RealAdmin({section}){const {plan}=useSite();const call=useServerFn(protectedRequest);const session=useQuery({queryKey:['salon-user'],queryFn:async()=>{const {data}=await supabase.auth.getUser();return data.user;}});const access=useQuery({queryKey:['salon-session',session.data?.id],queryFn:async()=>{const r=await call({data:{path:'/api/session',method:'GET'}});if(r.status!==200)throw Error(r.body.error);return r.body;},enabled:Boolean(session.data)});
 if(!adminSections.has(section))return <main className="admin-page wrap"><h1>Página não encontrada</h1><a href="/admin/agendar">Voltar ao painel</a></main>;
 if(session.isPending||(session.data&&access.isPending))return <main className="admin-page wrap"><p role="status">Verificando acesso…</p></main>;
 if(!access.data?.isAdmin)return <main className="admin-page admin-access-page"><header className="admin-access-header"><a href="/" className="admin-access-brand" aria-label="Página inicial"><BrandLogo/></a><a href="/" className="admin-access-back">Voltar ao site</a></header><section className="admin-access-card"><p className="eyebrow">ACESSO RESTRITO</p><h1>Painel de gestão</h1><p className="admin-access-intro">Acesse sua agenda, serviços e atendimentos.</p>{session.data&&<p className="admin-access-warning" role="alert">Sua conta não tem acesso à gestão. Entre com uma conta de administrador autorizada.</p>}<AccountAccess clientId="managed" redirectTo={'/admin/'+section}/></section></main>;
 const isPlatformAdmin=access.data.isPlatformAdmin===true;
 const lockedSections=[...adminSections].filter(slug=>!canOpenSection(plan,slug));
 return <AdminShell section={section} lockedSections={lockedSections} lockedPlan={requiredPlanFor} isPlatformAdmin={isPlatformAdmin}>
   {section==='inicio'&&!isPlatformAdmin
     ? <section className="form-panel"><p role="alert">A configuração inicial é exclusiva da administração da plataforma.</p><a href="/admin/configuracoes">Ir para Configurações</a></section>
     : lockedSections.includes(section)?<LockedSection plan={requiredPlanFor(section)}/>:<AdminPanel section={section}/>}
 </AdminShell>;
}
