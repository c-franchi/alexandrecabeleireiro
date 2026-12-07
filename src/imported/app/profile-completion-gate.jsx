import './mobile-flow.css';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { apiFetch } from '@/imported/api-client';
import { profileComplete } from '@/imported/lib/profile-completion';
import Profile from '@/imported/app/cliente/profile';
import SignOut from '@/imported/app/cliente/sign-out';
import BrandLogo from '@/imported/app/site-context';
import { Button } from '@/components/ui/button';

export default function ProfileCompletionGate({ children }) {
  const queryClient = useQueryClient();
  const session = useQuery({ queryKey: ['salon-user'], queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error && error.name !== 'AuthSessionMissingError') throw error;
    return data.user;
  }, staleTime: 60000, retry: false });
  const profile = useQuery({ queryKey: ['salon-profile', session.data?.id], enabled: Boolean(session.data), retry: false, queryFn: async () => {
    const response = await apiFetch('/api/cliente/profile');
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Não foi possível consultar seu perfil.');
    return data;
  }});
  const recovering = typeof window !== 'undefined' && window.location.pathname === '/auth' && (new URLSearchParams(window.location.search).get('mode') === 'password' || window.location.hash.includes('type=recovery'));
  if (recovering) return children;
  if (session.isPending || (session.data && profile.isPending)) return <main className="booking-page profile-completion-page"><div className="wrap profile-completion-content"><p role="status">Verificando seu perfil…</p></div></main>;
  if (session.isError || (session.data && profile.isError)) return <main className="booking-page profile-completion-page"><div className="wrap profile-completion-content"><p role="alert">Não foi possível verificar seu perfil.</p><Button className="button" onClick={() => { void session.refetch(); void profile.refetch(); }}>Tentar novamente</Button><SignOut /></div></main>;
  if (!session.data || profileComplete(profile.data)) return children;
  return <main className="booking-page profile-completion-page"><header className="mini-header wrap profile-completion-top"><a href="/" className="client-brand" aria-label="Página inicial"><BrandLogo /></a></header><div className="wrap profile-completion-content"><Profile key={session.data.id} initialProfile={profile.data} required onSaved={async () => {
    await queryClient.invalidateQueries({ queryKey: ['salon-profile', session.data.id] });
    await queryClient.invalidateQueries({ queryKey: ['salon-user'] });
  }} /><SignOut /></div></main>;
}