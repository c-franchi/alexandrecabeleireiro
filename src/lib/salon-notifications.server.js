import {buildPushPayload} from '@block65/webcrypto-web-push';
import {bookingNotice, communicationBrand, reminderStage, siteOrigin} from './communication-content';
import {renderCommunication} from './communication-email';
import {domainRequestPattern,retryDeveloperDomainNotices} from './professional-domain.server';
async function admin(){const {supabaseAdmin}=await import('@/integrations/supabase/client.server');return supabaseAdmin;}
async function settings(db){const {data,error}=await db.from('settings').select('key,value').in('key',['owner_notifications','installation_brand','barber_profile']);if(error)throw error;const out={};for(const item of data||[]){try{out[item.key]=JSON.parse(item.value);}catch{}}return out;}
export async function sendEmail(to,subject,text,id,html){const key=process.env['RESEND_API_KEY'];const db=await admin(),config=(await settings(db)).owner_notifications||{};if(!key||!config.from||!to)return {sent:false,reason:'sender_not_configured'};try{const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json','Idempotency-Key':id},body:JSON.stringify({from:config.from,to:[to],subject,text,...(html?{html}:{}),...(config.to?{reply_to:config.to}:{})})});if(!response.ok){const errorBody=await response.text();console.error('Resend send failed',response.status,errorBody);return {sent:false,reason:`provider_rejected_${response.status}`};}const data=await response.json();return {sent:true,id:data.id};}catch(error){console.error('Email transport failed',error instanceof Error?error.name:'transport');return {sent:false,reason:'transport_failed'};}}
export function pushPublicKey(){const {VAPID_PUBLIC_KEY,VAPID_PRIVATE_KEY,VAPID_SUBJECT}=process.env;return VAPID_PUBLIC_KEY&&VAPID_PRIVATE_KEY&&VAPID_SUBJECT?VAPID_PUBLIC_KEY:'';}
export async function sendPush(user,id,title,body,url,knownBrand){const publicKey=pushPublicKey(),privateKey=process.env['VAPID_PRIVATE_KEY'],subject=process.env['VAPID_SUBJECT'];if(!publicKey)return {sent:0,configured:false};
 const db=await admin(),brand=knownBrand||communicationBrand(await settings(db));
 const {data,error}=await db.from('push_subscriptions').select('endpoint,p256dh,auth').eq('user_sub',user).limit(50);if(error)throw error;
 async function deliver(sub){
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sub.endpoint));const suffix=Array.from(new Uint8Array(hash)).map(v=>v.toString(16).padStart(2,'0')).join('');const delivery=id+':'+suffix;
  const claim=await db.from('push_deliveries').insert({id:delivery,endpoint:sub.endpoint,created_at:new Date().toISOString()});
  if(claim.error){if(claim.error.code!=='23505')console.error('Push delivery claim failed',claim.error.code||'database');return 0;}
  try{
   const payload=await buildPushPayload({data:JSON.stringify({title,body,url,tag:id,icon:brand.heroLogo}),options:{ttl:id.includes(':2h')?7200:86400}},{endpoint:sub.endpoint,expirationTime:null,keys:{p256dh:sub.p256dh,auth:sub.auth}},{publicKey,privateKey,subject});
   const response=await fetch(sub.endpoint,{...payload,signal:AbortSignal.timeout(5000)});
   if(response.status===404||response.status===410){await db.from('push_subscriptions').delete().eq('endpoint',sub.endpoint).eq('user_sub',user);return 0;}
   if(response.ok)return 1;
   console.error('Push provider rejected delivery',response.status);
  }catch(error){console.error('Push transport failed',error instanceof Error?error.name:'transport');}
  await db.from('push_deliveries').delete().eq('id',delivery);
  return 0;
 }
 let sent=0;const subs=data||[];for(let start=0;start<subs.length;start+=5){const batch=await Promise.allSettled(subs.slice(start,start+5).map(deliver));for(const result of batch)if(result.status==='fulfilled')sent+=result.value;}
 return {sent,configured:true};
}
async function notifyOwnerDevice(user,item,brand){
 try{await sendPush(user,`owner:${item.id}`,`${item.title} | ${brand.name}`,'Há uma atualização na agenda ou no chat. Abra o painel para conferir.',item.link,brand);}
 catch(error){console.error('Owner push failed',error?.code||'delivery');}
}
async function ownerIds(db){const {data,error}=await db.from('user_roles').select('user_id').eq('role','admin').limit(50);if(error)throw error;return (data||[]).map(owner=>owner.user_id);}
async function sendOwnerNoticePush(db,item,brand){if(!pushPublicKey())return;const owners=await ownerIds(db);await Promise.all(owners.map(user=>notifyOwnerDevice(user,item,brand)));}
export async function deliverOwnerNotifications({retryPush=true}={}){const db=await admin(),all=await settings(db),brand=communicationBrand(all),config=all.owner_notifications||{};
 if(retryPush&&pushPublicKey()){
  const {data:recent}=await db.from('owner_notifications').select('id,title,link').not('id','like',domainRequestPattern).is('read_at',null).gte('created_at',new Date(Date.now()-86400000).toISOString()).order('created_at',{ascending:false}).limit(50);
  if(recent?.length){const owners=await ownerIds(db);for(const item of recent)await Promise.all(owners.map(user=>notifyOwnerDevice(user,item,brand)));}
 }
 if(!config.from||!config.to||!process.env['RESEND_API_KEY'])return {sent:0,configured:false};
 const {data}=await db.from('owner_notifications').select('*').not('id','like',domainRequestPattern).in('email_status',['PENDING','FAILED']).lt('email_attempts',5).order('created_at').limit(10);let sent=0;
 for(const item of data||[]){const notice={heading:item.title,description:'Há uma atualização no atendimento do salão.',detail:item.body,url:siteOrigin(brand)+(item.link?.startsWith('/')&&!item.link.startsWith('//')?item.link:'/admin/agenda')};const rendered=await renderCommunication(brand,notice);const result=await sendEmail(config.to,`${item.title} | ${brand.name}`,rendered.text,item.id,rendered.html);await db.from('owner_notifications').update({email_status:result.sent?'SENT':'FAILED',email_attempts:(item.email_attempts||0)+1,last_attempt_at:new Date().toISOString(),email_provider_id:result.id||null,email_error:result.reason||null}).eq('id',item.id);if(result.sent)sent++;}return {sent,configured:true};}
export async function recordOwnerNotice(id,title,body,link='/admin/agenda',kind='BOOKING') {const db=await admin();const {error}=await db.from('owner_notifications').upsert({id,kind,title,body,link,created_at:new Date().toISOString()},{onConflict:'id',ignoreDuplicates:true});if(error)throw error;}
export async function notifyBooking(booking,kind,eventId,stage){const db=await admin(),brand=communicationBrand(await settings(db)),notice=bookingNotice(kind,booking,brand,stage);
 if(booking.user_sub){await sendPush(booking.user_sub,eventId,`${notice.heading} | ${brand.name}`,notice.pushBody,'/cliente');const {data:profile}=await db.from('profiles').select('email').eq('id',booking.user_sub).maybeSingle();const rendered=await renderCommunication(brand,notice);const result=await sendEmail(profile?.email,notice.subject,rendered.text,eventId+':email',rendered.html);return result;}return {sent:false,reason:'no_customer_account'};}
export async function notifyChat(user,id,sender){const db=await admin();if(sender==='CLIENT'){
 const item={id:`chat:${id}`,title:'Nova mensagem de cliente',link:`/admin/chat?sub=${encodeURIComponent(user)}`};
 await recordOwnerNotice(item.id,item.title,'Você recebeu uma mensagem. Abra o chat para responder.',item.link,'CHAT');
 if(pushPublicKey()){
  try{await sendOwnerNoticePush(db,item,communicationBrand(await settings(db)));}
  catch(error){console.error('Chat push failed',error?.code||'delivery');}
 }
 await deliverOwnerNotifications({retryPush:false});return;
 }
 const brand=communicationBrand(await settings(db));
 const notice={heading:'Nova mensagem do profissional',description:'O profissional respondeu no chat. Entre na sua conta para ler e responder.',detail:brand.name,url:siteOrigin(brand)+'/cliente'};
 await sendPush(user,`chat:${id}`,`${notice.heading} | ${brand.name}`,'Abra o chat na sua conta para conferir.','/cliente');const {data:profile}=await db.from('profiles').select('email').eq('id',user).maybeSingle();const rendered=await renderCommunication(brand,notice);await sendEmail(profile?.email,`${notice.heading} | ${brand.name}`,rendered.text,`chat:${id}:email`,rendered.html);}
export async function reminderJob(){const db=await admin();await db.rpc('salon_expire_pix');const {data:bs,error}=await db.from('bookings').select('*,services(name,duration_min)').eq('status','CONFIRMED').gte('date',new Date(Date.now()-86400000).toISOString().slice(0,10)).lte('date',new Date(Date.now()+3*86400000).toISOString().slice(0,10)).limit(300);if(error)throw error;let sent=0;for(const b of bs||[]){const stage=reminderStage(b.date,b.time);if(!stage)continue;const id=`reminder:${b.id}:${stage}`;const result=await notifyBooking(b,'reminder',id,stage);await recordOwnerNotice(id,'Lembrete de agendamento',`${b.name} · ${b.services?.name} · ${b.date} às ${b.time.slice(0,5)}.`,'/admin/agenda','REMINDER');if(result.sent)sent++;}const owner=await deliverOwnerNotifications();if(process.env['RESEND_API_KEY'])await retryDeveloperDomainNotices(db,sendEmail).catch(()=>{});return {ok:true,clientEmailsSent:sent,ownerEmailsSent:owner.sent};}
