import {createFileRoute} from '@tanstack/react-router';
import {Webhook} from 'svix';
export const Route=createFileRoute('/api/public/webhooks/resend')({staticData: { sitemap: false },server:{handlers:{POST:async({request})=>{
 const secret=process.env['RESEND_WEBHOOK_SECRET'];if(!secret)return Response.json({error:'Webhook não configurado'},{status:503});
 const raw=await request.text();let event:{type?:string;data?:{email_id?:string;bounce?:{message?:string}}};
 try{new Webhook(secret).verify(raw,{'svix-id':request.headers.get('svix-id')||'','svix-timestamp':request.headers.get('svix-timestamp')||'','svix-signature':request.headers.get('svix-signature')||''});event=JSON.parse(raw);}catch{return Response.json({error:'Assinatura inválida'},{status:400});}
 const id=event.data?.email_id;const states:Record<string,string>={'email.delivered':'DELIVERED','email.bounced':'BOUNCED','email.failed':'FAILED','email.delivery_delayed':'DELAYED'};const state=event.type?states[event.type]:undefined;
 if(id&&id.length<150&&state){const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const {error}=await supabaseAdmin.from('owner_notifications').update({email_status:state,email_error:event.type==='email.bounced'?event.data?.bounce?.message?.slice(0,180)||'Destinatário rejeitado':null}).eq('email_provider_id',id);if(error)return Response.json({error:'Falha ao registrar entrega'},{status:500});}
 return Response.json({ok:true});
}}}});
