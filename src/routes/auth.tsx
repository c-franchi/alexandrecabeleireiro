import {createFileRoute} from '@tanstack/react-router';
import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {salonHead} from '@/lib/page-head';
import AuthScreen, {AuthLoading} from '@/imported/app/auth-screen';

export const Route=createFileRoute('/auth')({staticData: { sitemap: false },head:()=>{const head=salonHead('Confirmação de conta','Confirme seu e-mail ou escolha uma nova senha.');return {...head,meta:[...head.meta,{name:'robots',content:'noindex'}]};},component:AuthPage});

function takeAuthReturn() {
  let saved = '';
  try {
    saved = sessionStorage.getItem('salon-auth-return') || '';
    sessionStorage.removeItem('salon-auth-return');
  } catch { /* when storage is unavailable, use the client area */ }
  if (!saved.startsWith('/') || saved.startsWith('//')) return '/cliente';
  const url = new URL(saved, window.location.origin);
  return url.origin === window.location.origin && url.pathname !== '/auth' ? url.pathname + url.search + url.hash : '/cliente';
}

export function AuthPage(){
 const [mode,setMode]=useState<'waiting'|'reset'|'password'|'done'|'error'>('waiting'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
   let active=true;
   const run=async()=>{
     const query=new URLSearchParams(window.location.search);
     const fragment=new URLSearchParams(window.location.hash.slice(1));
     if(query.get('mode')==='reset'){setMode('reset');return;}
     if(fragment.get('type')==='recovery'||query.get('mode')==='password'){setMode('password');return;}
     try {
       const {data,error}=await supabase.auth.getSession();
       if(!active)return;
       if(data.session){window.location.replace(takeAuthReturn());return;}
       if(error || query.has('error') || fragment.has('error') || query.has('code') || fragment.has('access_token')){
         setMessage('Não foi possível concluir a entrada. Volte e tente novamente.');
         setMode('error');
       }else{
         setMessage('Confira seu e-mail ou entre com sua conta para continuar.');
         setMode('done');
       }
     } catch {
       if(active){setMessage('Não foi possível concluir a entrada. Tente novamente.');setMode('error');}
     }
   };
   void run();
   return ()=>{active=false;};
 },[]);
 async function submit(e:React.FormEvent){
   e.preventDefault();setBusy(true);setMessage('');
   try {
     const {error}=mode==='reset'?await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/auth?mode=password'}):await supabase.auth.updateUser({password});
     if(error)throw error;
     setMessage(mode==='reset'?'Confira seu e-mail para escolher uma nova senha.':'Senha atualizada. Você pode entrar na sua conta.');setMode('done');
   } catch(error){
     setMessage(error instanceof Error?error.message:'Não foi possível continuar.');
   } finally { setBusy(false); }
 }
 if(mode==='waiting'||busy)return <AuthLoading/>;
 const form=mode==='reset'||mode==='password';
 return <AuthScreen view="account" footer={<a href="/cliente">Ir para Área do Cliente</a>}><section className="form-panel">
   <h1>{mode==='reset'?'Recuperar acesso':mode==='password'?'Escolha uma nova senha':mode==='error'?'Não foi possível entrar':'Confira sua conta'}</h1>
   {form&&<form className="stack" onSubmit={submit}>{mode==='reset'?<label>E-mail<input autoComplete="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>:<label>Nova senha<input autoComplete="new-password" type="password" minLength={10} required value={password} onChange={e=>setPassword(e.target.value)}/></label>}<Button className="button" type="submit">{mode==='reset'?'Enviar e-mail':'Salvar senha'}</Button></form>}
   {message&&<p role={mode==='error'||form?'alert':'status'}>{message}</p>}
 </section></AuthScreen>;
}
