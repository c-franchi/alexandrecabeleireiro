import {useQuery} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {supabase} from '@/integrations/supabase/client';
import {protectedRequest} from '@/lib/salon.functions';
import AuthScreen from '@/imported/app/auth-screen';
import SignOut from '@/imported/app/cliente/sign-out';
import {Button} from '@/components/ui/button';
import {adminSections} from '@/imported/lib/admin-nav';
import {useSite} from '@/imported/app/site-context';
import {canOpenSection,requiredPlanFor} from '@/imported/lib/plans';
import LockedSection from './locked-section';
import AccountAccess from '@/imported/app/cliente/account-access';
import AdminShell from './shell';
import AdminPanel from './panel';
import DemoAdmin from './demo-panel';
export default function AdminPage({section='agendar'}){const {demoTheme}=useSite();return demoTheme?<DemoAdmin section={section}/>:<RealAdmin section={section}/>;}
function RealAdmin({section}){const {plan}=useSite();const call=useServerFn(protectedRequest);const session=useQuery({queryKey:['salon-user'],queryFn:async()=>{const {data,error}=await supabase.auth.getUser();if(error&&error.name!=='AuthSessionMissingError')throw error;return data.user;}});const access=useQuery({queryKey:['salon-session',session.data?.id],queryFn:async()=>{const r=await call({data:{path:'/api/session',method:'GET'}});if(r.status!==200)throw Error(r.body.error);return r.body;},enabled:Boolean(session.data)});
 if(!adminSections.has(section))return <main className="admin-page wrap"><h1>Página não encontrada</h1><a href="/admin/agendar">Voltar ao painel</a></main>;
 if(session.isPending||(session.data&&access.isPending))return <AuthScreen view="admin-loading"><section className="form-panel"><p role="status">Verificando acesso…</p></section></AuthScreen>;
 if(session.isError||(session.data&&access.isError))return <AuthScreen view="admin-error" footer={<a href="/">Voltar ao site</a>}><section className="form-panel"><h1>Não foi possível verificar o acesso</h1><Button type="button" className="button" onClick={()=>{if(session.isError)void session.refetch();else void access.refetch();}}>Tentar novamente</Button></section></AuthScreen>;
 if(!access.data?.isAdmin)return <AuthScreen view={session.data?'admin-denied':'admin-login'} footer={<a href="/">Voltar ao site</a>}><section className="form-panel"><p className="eyebrow">ACESSO RESTRITO</p><h1>{session.data?'Acesso restrito à administração':'Painel de gestão'}</h1>
   {session.data ? <><p role="alert">Sua conta não tem acesso à gestão. Você pode continuar na Área do Cliente ou entrar com uma conta de administrador.</p><div className="salon-auth-denied"><a className="button" href="/cliente">Ir para Área do Cliente</a><SignOut label="Trocar de conta" returnTo={'/admin/'+section}/></div></> : <AccountAccess clientId="managed" redirectTo={'/admin/'+section} allowRegistration={false}/>}
 </section></AuthScreen>;
 const isPlatformAdmin=access.data.isPlatformAdmin===true;
 const lockedSections=[...adminSections].filter(slug=>!canOpenSection(plan,slug));
 return <AdminShell section={section} lockedSections={lockedSections} lockedPlan={requiredPlanFor} isPlatformAdmin={isPlatformAdmin}>
   {section==='inicio'&&!isPlatformAdmin
     ? <section className="form-panel"><p role="alert">A configuração inicial é exclusiva da administração da plataforma.</p><a href="/admin/configuracoes">Ir para Configurações</a></section>
     : lockedSections.includes(section)?<LockedSection plan={requiredPlanFor(section)}/>:<AdminPanel section={section}/>}
 </AdminShell>;
}
