import {useState} from 'react';
import {lovable} from '@/integrations/lovable';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import Link from '@/imported/link';
function GoogleMark(){return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>}
export default function GoogleLogin({redirectTo='/cliente',termsAccepted}){
 const [accepted,setAccepted]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const consent=termsAccepted??accepted;
 async function login(provider){
  if(!consent){setError('Para entrar com Google, primeiro marque a caixa “Li e aceito os Termos de Serviço”.');const box=document.querySelector('.legal-acceptance input');box?.scrollIntoView({behavior:'smooth',block:'center'});box?.focus();return;}setBusy(true);setError('');
  try{const safe=redirectTo.startsWith('/')&&!redirectTo.startsWith('//')?redirectTo:'/cliente';try { sessionStorage.setItem('salon-auth-return',safe); } catch { /* callback can still open the client area */ }
   const result=await lovable.auth.signInWithOAuth(provider,{redirect_uri:window.location.origin+'/auth'});
   if(result.error)throw result.error;if(result.redirected)return;
   const {data}=await supabase.auth.getUser();if(data.user)window.location.assign(safe);
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível entrar.');}finally{setBusy(false);}
 }
 return <div className="google-login">{termsAccepted===undefined&&<label className="legal-acceptance"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>Li e aceito os <Link href="/termos-de-servico">Termos de Serviço</Link> e estou ciente da <Link href="/politica-de-privacidade">Política de Privacidade</Link>.</span></label>}<div className="auth-provider-buttons"><Button variant="google" className={consent?undefined:'opacity-60'} disabled={busy} onClick={()=>login('google')}><GoogleMark/>Continuar com Google</Button></div>{!consent&&!error&&<p className="account-hint">Marque o aceite dos termos para liberar o login com Google.</p>}{error&&<p className="error" role="alert">{error}</p>}</div>
}
