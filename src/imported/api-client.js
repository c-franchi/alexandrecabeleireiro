import { supabase } from '@/integrations/supabase/client';
import { publicRequest, protectedRequest } from '@/lib/salon.functions';
import { convertImageToWebP } from '@/lib/image-webp';
function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json'}});}
async function encodeBody(body){
 if(body instanceof FormData){const obj={};for(const [key,value] of body.entries()){let v=value;if(value instanceof File){const prepared=await convertImageToWebP(value);if(prepared.size>8*1024*1024)throw Error('Arquivo muito grande. Máximo: 8 MB.');const bytes=new Uint8Array(await prepared.arrayBuffer());let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);v={name:prepared.name,type:prepared.type,base64:btoa(binary)};}if(key==='images')obj[key]=[...(obj[key]||[]),v];else obj[key]=v;}return obj;}
 return typeof body==='string'?JSON.parse(body):body;
}
export async function apiFetch(input,options={}){
 const path=String(input),method=options.method||'GET';
 if(!path.startsWith('/api/'))return globalThis.fetch(input,options);
 try{
 if(path==='/api/auth/csrf')return response({token:'cloud-session'});
 if(path==='/api/auth/logout'){const out=await supabase.auth.signOut();if(out.error)await supabase.auth.signOut({scope:'local'});return response({ok:true});}
 if(path==='/api/auth/me'){const {data}=await supabase.auth.getUser();return response(data.user?{sub:data.user.id,email:data.user.email,name:data.user.user_metadata?.['name']||data.user.user_metadata?.['full_name']||''}:null);}
 if(path==='/api/auth/password'){
  const body=await encodeBody(options.body);
  if(body.acceptedLegal!==true)return response({error:'Aceite os termos para continuar.'},400);
  const result=body.action==='register'?await supabase.auth.signUp({email:body.email,password:body.password,options:{data:{name:body.name},emailRedirectTo:window.location.origin+'/auth'}}):await supabase.auth.signInWithPassword({email:body.email,password:body.password});
  return result.error?response({error:result.error.message},400):response({ok:true,confirmationRequired:body.action==='register'&&!result.data.session});
 }
 const body=await encodeBody(options.body); const data={path,method,...(body===undefined?{}:{body})};
 const publicPaths=['/api/site','/api/pro-site','/api/services','/api/store','/api/availability'];
 const {data:session}=await supabase.auth.getSession();const fn=publicPaths.some(p=>path.split('?')[0]===p)||(path==='/api/cliente/orders'&&method==='POST'&&!session.session)?publicRequest:protectedRequest;
 const result=await fn({data}); return response(result.body,result.status);
 }catch(error){return response({error:error instanceof Error?error.message:'Não foi possível concluir. Tente novamente.'},500);}
}
