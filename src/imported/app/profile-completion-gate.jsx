import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { apiFetch } from '@/imported/api-client';
import { profileComplete } from '@/imported/lib/profile-completion';
import Profile from '@/imported/app/cliente/profile';
import SignOut from '@/imported/app/cliente/sign-out';
import AuthScreen, { AuthLoading } from '@/imported/app/auth-screen';
import { Button } from '@/components/ui/button';

export default function ProfileCompletionGate({ children }) {
  const authPage = typeof window !== 'undefined' && window.location.pathname === '/auth';
  const queryClient = useQueryClient();
  const session = useQuery({ queryKey: ['salon-user'], queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error && error.name !== 'AuthSessionMissingError') throw error;
    return data.user;
  }, enabled: !authPage, staleTime: 60000, retry: false });
  const profile = useQuery({ queryKey: ['salon-profile', session.data?.id], enabled: !authPage && Boolean(session.data), retry: false, queryFn: async () => {
    const response = await apiFetch('/api/cliente/profile');
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Não foi possível consultar seu perfil.');
    return data;
  }});
  // The callback must finish resolving navigation before the destination profile gate runs.
  if (authPage) return children;
  if (session.isPending || (session.data && profile.isPending)) return <AuthLoading />;
  if (session.isError || (session.data && profile.isError)) return <AuthScreen view="profile-error" footer={<SignOut />}><section className="form-panel"><p role="alert">Não foi possível verificar seu perfil.</p><Button className="button" onClick={() => { if (session.isError) void session.refetch(); else void profile.refetch(); }}>Tentar novamente</Button></section></AuthScreen>;
  if (!session.data || profileComplete(profile.data)) return children;
  return <AuthScreen view="profile-required" footer={<SignOut />}><Profile key={session.data.id} initialProfile={profile.data} required onSaved={async () => {
    await queryClient.invalidateQueries({ queryKey: ['salon-profile', session.data.id] });
    await queryClient.invalidateQueries({ queryKey: ['salon-user'] });
  }} /></AuthScreen>;
}
