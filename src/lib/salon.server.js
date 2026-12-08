import {createClient} from '@supabase/supabase-js';

import {notifyBooking,notifyChat,recordOwnerNotice,deliverOwnerNotifications,pushPublicKey,sendEmail} from './salon-notifications.server';
import {defaultBrand as defaults, resolveInstallationBrand} from '@/imported/lib/brand';
import {availableTimes,parseSchedule,parseBookingRules,parseClosedInterval,parseBlocks,occupiedSlotsFor,validSchedule,validClosedInterval,validDate,salonTimeStamp,dayInSalon} from '@/imported/lib/booking';
import {apiModule,canUse,planFrom,isPlan} from '@/imported/lib/plans';
import {themes,isTheme} from '@/imported/lib/themes';
import {canManagePlan} from './platform-policy';
import {attendanceExtraReport} from '@/imported/lib/attendance-extras';
import {attendanceValue,maxAttendanceCents} from '@/imported/lib/attendance-pricing';
import {profileComplete} from '@/imported/lib/profile-completion';
import {bookingView,clientNoticePattern,getClientBookingNotices,labelBookingReceipts,makeBookingReceipt,markClientBookingNotice,readReceipt,recordClientBookingNotice,scopedReceiptKey,validReceiptKey} from './chat-booking-receipt.server';
import {bookingIntentKind} from '@/imported/lib/chat-booking';
import {planPortfolioMedia,portfolioImageUrls,savePortfolioMedia} from './portfolio-media.server';
import {domainName,domainRequestPattern,professionalDomainRequest,professionalDomainRequests,resolveProfessionalDomainRequest,submitProfessionalDomainRequest} from './professional-domain.server';
const ok=(body,status=200)=>({body,status});
const fail=(message,status=400)=>ok({error:message},status);
const now=()=>new Date().toISOString();
export const MAIN='00000000-0000-0000-0000-000000000000';
const slugOk=v=>typeof v==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(v)&&!['www','demo','barber','pet','estetica','saude','geral','admin','api','mail'].includes(v);
async function activePro(id){if(id===MAIN)return null;const admin=await privileged();return row(admin.from('professionals').select('id,slug,name,bio,whatsapp,schedule').eq('id',id).eq('active',true));}
function client(){const key=process.env['SUPABASE_PUBLISHABLE_KEY'];const url=process.env['SUPABASE_URL'];if(!key||!url)throw Error('Cloud configuration unavailable');return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const headers=new Headers(init?.headers);if(key.startsWith('sb_')&&headers.get('Authorization')===`Bearer ${key}`)headers.delete('Authorization');headers.set('apikey',key);return fetch(input,{...init,headers});}}});}
async function rows(query){const {data,error}=await query;if(error)throw error;return data||[];}
async function row(query){const {data,error}=await query.maybeSingle();if(error)throw error;return data;}
async function write(query){const {error}=await query;if(error)throw error;}
async function config(db){const r=await rows(db.from('settings').select('key,value'));const out={};for(const v of r){try{out[v.key]=JSON.parse(v.value);}catch{out[v.key]=v.value;}}return out;}
function stringify(value){return value===undefined?null:JSON.stringify(value);}
async function privileged(){const {supabaseAdmin}=await import('@/integrations/supabase/client.server');return supabaseAdmin;}
async function photos(db,products){const media=await rows(db.from('product_images').select('product_id,image_key,sort_order').order('sort_order'));let admin;
 return Promise.all(products.map(async product=>{const keys=media.filter(v=>v.product_id===product.id).map(v=>v.image_key);if(!keys.length&&product.image_key)keys.push(product.image_key);const urls=await Promise.all(keys.map(async key=>{if(key.startsWith('/__l5e/'))return key;admin??=await privileged();const {data}=await admin.storage.from('salon-media').createSignedUrl(key,3600);return data?.signedUrl||null;}));return {...product,image_keys:keys,image_urls:urls.filter(Boolean),image_url:urls[0]||null};}));}
async function catalogProducts(db){
 const products=await rows(db.from('products').select('id,name,description,price_cents,stock,allow_preorder,image_key').eq('active',1).order('name'));
 return (await photos(db,products)).map(p=>({
  id:p.id,name:p.name,description:p.description,price_cents:p.price_cents,stock:p.stock,allow_preorder:p.allow_preorder,
  image_urls:p.image_urls,image_url:p.image_url,
 }));
}
async function portfolioPhotos(items){
 if(!items.length)return [];
 const admin=await privileged(),bucket=admin.storage.from('salon-media');
 const sign=async key=>{const {data}=await bucket.createSignedUrl(key,3600);return data?.signedUrl||null;};
 return Promise.all(items.map(async ({image_key,...item})=>({...item,...await portfolioImageUrls(image_key,sign)})));
}
async function occupied(db,date,pid=MAIN){return (await rows(db.rpc('salon_occupancy',{_date:date,_pid:pid}))).map(r=>r.slot);}
async function availabilityContext(db,service,settings){const chosen=await row(db.from('services').select('*').eq('id',service).eq('active',1));if(!chosen)return null;const pid=chosen.professional_id||MAIN;let schedule=settings.schedule||{},closed=settings.closed_interval||undefined;if(pid!==MAIN){const pro=await activePro(pid);if(!pro)return null;schedule=pro.schedule||{};closed=undefined;}return {chosen,pid,schedule,closed};}
function timesFor(ctx,date,used,settings){return availableTimes(date,ctx.chosen.duration_min,ctx.schedule,used,settings.booking_rules||undefined,parseBlocks(ctx.chosen.interleaved_blocks,ctx.chosen.duration_min),ctx.closed);}
async function availability(db,service,date,settings,exclude){const ctx=await availabilityContext(db,service,settings);if(!ctx)return [];const {chosen,pid,schedule,closed}=ctx;let used=await occupied(db,date,pid);if(exclude){const admin=await privileged();const own=await rows(admin.from('booked_slots').select('slot').eq('booking_id',exclude).eq('date',date));used=used.filter(s=>!own.some(r=>r.slot===s));}return availableTimes(date,chosen.duration_min,schedule,new Set(used),settings.booking_rules||undefined,parseBlocks(chosen.interleaved_blocks,chosen.duration_min),closed);}
async function publicBody(request){const db=client(),url=new URL(request.path,'https://local.app'),path=url.pathname;
 if(request.method!=='GET'&&!(request.method==='POST'&&path==='/api/cliente/orders'))return fail('Acesso negado.',403);
 if(path==='/api/site'){const [settings,services,products,portfolio]=await Promise.all([config(db),rows(db.from('services').select('*').eq('active',1).eq('professional_id',MAIN).order('name')),catalogProducts(db),rows(db.from('portfolio').select('*').eq('active',1).order('sort_order'))]);return ok({brand:resolveInstallationBrand(settings),services,products,portfolio:await portfolioPhotos(portfolio),plan:planFrom(settings)});}
 if(path==='/api/services'){const slug=url.searchParams.get('pro');let pid=MAIN;if(slug){const admin=await privileged();const pro=await row(admin.from('professionals').select('id').eq('slug',slug).eq('active',true));if(!pro)return ok([]);pid=pro.id;}return ok(await rows(db.from('services').select('*').eq('active',1).eq('professional_id',pid).order('name')));}
 if(path==='/api/pro-site'){const slug=url.searchParams.get('slug'),host=(url.searchParams.get('host')||'').toLowerCase().replace(/:\d+$/,'');const admin=await privileged();let q=admin.from('professionals').select('id,slug,name,bio,whatsapp').eq('active',true);if(slug)q=q.eq('slug',slug);else if(host)q=q.eq('custom_domain',host);else return fail('Profissional não encontrado.',404);const pro=await row(q);if(!pro)return fail('Profissional não encontrado.',404);const services=await rows(db.from('services').select('*').eq('active',1).eq('professional_id',pro.id).order('name'));const {id,...open}=pro;return ok({professional:open,services});}
 if(path==='/api/store')return ok(await catalogProducts(db));
 if(path==='/api/availability'){
  const service=url.searchParams.get('service'),date=url.searchParams.get('date'),month=url.searchParams.get('month');if(!service)return fail('Escolha um serviço.');
  const settings=await config(db);const admin=await privileged();await admin.rpc('salon_expire_pix');
  if(date){if(!validDate(date))return fail('Data inválida.');return ok({times:await availability(db,service,date,settings)});}
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||''))return fail('Mês inválido.');const ctx=await availabilityContext(db,service,settings);if(!ctx)return ok({dates:[]});const days=new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate();const candidates=Array.from({length:days},(_,i)=>month+'-'+String(i+1).padStart(2,'0')).filter(at=>timesFor(ctx,at,new Set(),settings).length);const checked=await Promise.all(candidates.map(async at=>timesFor(ctx,at,new Set(await occupied(db,at,ctx.pid)),settings).length?at:null));return ok({dates:checked.filter(Boolean)});
 }
 if(path==='/api/cliente/orders'&&request.method==='POST')return checkout(request.body,db,null);
 return fail('Recurso não encontrado.',404);
}
export async function publicDispatch(request){try{return await publicBody(request);}catch(error){console.error('Salon public action failed',error?.code||'request');return fail('Não foi possível carregar. Tente novamente.',503);}}
async function bookings(db,month,pid){let query=db.from('bookings').select('*,services(name,duration_min)').order('date',{ascending:false}).order('time',{ascending:false}).limit(200);if(pid)query=query.eq('professional_id',pid);if(month)query=query.gte('date',month+'-01').lt('date',nextMonth(month));const result=await rows(query),completions=await rows(db.from('service_completions').select('*').is('voided_at',null));return result.map(({services,...b})=>{const completion=completions.find(c=>c.booking_id===b.id);return {...b,service_name:services?.name,duration_min:services?.duration_min,completion_id:completion?.id||null,revenue_cents:completion?.revenue_cents||0,cost_cents:0};});}
function nextMonth(month){const [y,m]=month.split('-').map(Number);return new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);}
async function saveConfig(db,key,value){await write(db.from('settings').upsert({key,value:JSON.stringify(value)}));return ok({ok:true});}
async function userDetails(context){const {data,error}=await context.supabase.auth.getUser();if(error||!data.user)throw Error('Sign in required');return data.user;}
function goodService(b){return typeof b.name==='string'&&b.name.trim().length>0&&b.name.length<=100&&Number.isInteger(b.duration_min)&&b.duration_min>=15&&b.duration_min<=480&&b.duration_min%15===0&&Number.isInteger(b.price_cents)&&b.price_cents>=0&&b.price_cents<=10000000;}
async function reserve(db,user,b,adminMode=false){if(!b||!validDate(b.date)||!/^([01]\d|2[0-3]):(00|15|30|45)$/.test(b.time||'')||!b.name?.trim()||b.name.length>100||!/^\+?[\d()\s-]{8,20}$/.test(b.phone||''))return fail('Confira serviço, data, horário, nome e telefone.');if(!adminMode&&(b.acceptedLegal!==true||b.legalVersion!=='2026-09-26'))return fail('Aceite os Termos de Serviço para confirmar.');const settings=await config(db),service=await row(db.from('services').select('*').eq('id',b.service).eq('active',1));if(!service)return fail('Serviço indisponível.',404);if(!(await availability(db,b.service,b.date,settings)).includes(b.time))return fail('Horário indisponível.',409);const method=service.professional_id&&service.professional_id!==MAIN?'IN_PERSON':b.payment_method||'IN_PERSON';if(service.price_variable&&method==='PIX')return fail('O valor é combinado após avaliação. Reserve sem pagamento antecipado.');if(method==='PIX'&&!settings.pix)return fail('Pix ainda não configurado. Escolha pagar no atendimento.',409);if(adminMode&&service.price_variable&&b.payment==='PAID_NOW')return fail('Defina o valor após avaliação.');const admin=await privileged();const {data,error}=await admin.rpc('salon_create_booking',{_user:user.id,_service:b.service,_date:b.date,_time:b.time,_name:b.name.trim(),_phone:b.phone.trim(),_method:method,_slots:occupiedSlotsFor(b.time,service.duration_min,parseBlocks(service.interleaved_blocks,service.duration_min))});if(error)return fail('Esse horário acabou de ser reservado ou bloqueado.',409);if(adminMode&&b.payment==='PAID_NOW')await write(admin.from('bookings').update({payment_status:'PAID'}).eq('id',data));if(service.professional_id===MAIN)await deliverOwnerNotifications().catch(()=>{});const reserved=await row(admin.from('bookings').select('*,services(name)').eq('id',data));if(reserved){if(!adminMode)await saveClientNotice(admin,null,reserved,'confirmed');await notifyBooking(reserved,'confirmed',`booking:${data}:confirmed`).catch(()=>{});}return ok({id:data,expiresAt:method==='PIX'?new Date(Date.now()+15*60000).toISOString():null},201);}
async function saveClientNotice(admin,before,booking,kind){
 try{await recordClientBookingNotice(admin,before,booking,kind);}
 catch(error){console.error('Client inbox notice was not recorded',error?.code||'write');}
}
async function finishBookingChange(admin,booking,current,kind,eventId,receipt){
 const main=booking.professional_id===MAIN;
 await saveClientNotice(admin,booking,current,kind);
 let message=null;
 if(receipt){
  try{message=await makeBookingReceipt(admin,booking,current,kind==='cancelled'?'cancel':'reschedule',receipt.key);}
  catch(error){console.error('Booking changed but chat receipt was not confirmed',error?.code||'write');}
 }
 const delivery=(async()=>{
  if(main)await recordOwnerNotice(eventId,kind==='cancelled'?'Agendamento cancelado':'Agendamento remarcado',`${booking.name} · ${current.date} às ${current.time}.`).catch(()=>{});
  await notifyBooking(current,kind,eventId).catch(()=>{});
  if(main)await deliverOwnerNotifications().catch(()=>{});
 })();
 if(receipt?.waitUntil){try{receipt.waitUntil(delivery);}catch{await delivery;}}else await delivery;
 return receipt?ok({ok:true,booking:bookingView(current),message,receiptStored:Boolean(message)}):ok({ok:true});
}
async function changeBooking(db,user,b,isAdmin,receipt){
 let query=db.from('bookings').select('*,services(*)').eq('id',b.id);
 if(!isAdmin)query=query.eq('user_sub',user.id);
 if(receipt?.sub)query=query.eq('user_sub',receipt.sub).eq('professional_id',MAIN);
 const booking=await row(query);if(!booking)return fail('Agendamento não encontrado.',404);
 if(receipt){
  receipt={...receipt,key:await scopedReceiptKey(receipt.key,booking,b)};
  const prior=await readReceipt(await privileged(),booking.user_sub,receipt.key);
  if(prior)return ok({ok:true,booking:bookingView(booking),message:prior,receiptStored:true});
 }
 if(booking.status==='CANCELLED')return fail('Agendamento cancelado.',409);
 if(['cancel','reschedule'].includes(b.action)&&booking.attendance_pricing?.items?.some(item=>['product','supply'].includes(item.kind)))
  return fail('Há consumo registrado neste atendimento. Peça ao profissional para conferir o estoque antes de alterar a reserva.',409);
 if(receipt&&salonTimeStamp(booking.date,booking.time)<=Date.now())return fail('Este horário já passou.',409);
 if(b.expected_date!==undefined&&(booking.date!==b.expected_date||booking.time?.slice(0,5)!==b.expected_time))return fail('O horário mudou. Confira a agenda antes de tentar de novo.',409);
 if(isAdmin&&['cancel','reschedule','edit','quote','attendance-value'].includes(b.action)&&await row(db.from('service_completions').select('id').eq('booking_id',b.id).is('voided_at',null)))return fail('Estorne a conclusão antes de alterar o atendimento.',409);
 if(isAdmin&&b.action==='attendance-items'&&booking.professional_id===MAIN)
  return attendanceExtrasCall(user,'save',booking.id,{items:b.items,service_cents:b.service_cents,version:b.version??null,next_version:b.next_version});
 if(isAdmin&&['attendance-value','quote'].includes(b.action)&&Array.isArray(booking.attendance_pricing?.items))
  return fail('Edite os produtos e serviços avulsos no formulário de extras.',409);
 if(isAdmin&&['attendance-value','quote','paid'].includes(b.action))return changeAttendancePrice(booking,user,b);
 const settings=await config(db),rules=settings.booking_rules||parseBookingRules(null);
 if(!isAdmin&&salonTimeStamp(booking.date,booking.time)<Date.now()+rules.cancelHours*3600000)return ok({error:`Alterações precisam ser solicitadas com pelo menos ${rules.cancelHours} horas de antecedência. Peça ajuda ao profissional pelo chat.`,code:'TIME_LIMIT_REACHED'},409);
 if(!isAdmin&&booking.payment_status==='PAID'&&b.action==='cancel')return ok({error:'Este agendamento já foi pago. Peça ao profissional para confirmar o cancelamento e combinar o reembolso.',code:'CONTACT_TO_CANCEL'},409);
 const admin=await privileged();
 if(b.action==='cancel'){
  await write(admin.rpc('salon_change_booking',{_id:b.id,_user:user.id,_action:'cancel'}));
  return finishBookingChange(admin,booking,{...booking,status:'CANCELLED'},'cancelled',`booking:${b.id}:cancelled`,receipt);
 }
 if(b.action==='reschedule'||(isAdmin&&b.action==='edit')){
  const selectedId=isAdmin&&b.action==='edit'?b.service_id:booking.service_id;
  const service=await row(db.from('services').select('*').eq('id',selectedId));
  if(!service||service.professional_id!==booking.professional_id)return fail('Serviço indisponível.');
  if(isAdmin&&b.action==='edit'&&(booking.payment_status==='PAID'||booking.attendance_pricing)&&selectedId!==booking.service_id)return fail('Um atendimento pago ou com valor final registrado não pode trocar de serviço.',409);
  if(!validDate(b.date)||!(await availability(db,selectedId,b.date,settings,b.id)).includes(b.time))return fail('Horário indisponível.',409);
  if(b.action==='reschedule'&&b.date===booking.date&&b.time===booking.time.slice(0,5))return fail('Escolha um horário diferente do atual.',409);
  const {error}=await admin.rpc('salon_change_booking',{_id:b.id,_user:user.id,_action:'reschedule',_date:b.date,_time:b.time,_slots:occupiedSlotsFor(b.time,service.duration_min,parseBlocks(service.interleaved_blocks,service.duration_min))});
  if(error?.code==='23505'||error?.message==='Time blocked')return fail('O novo horário acabou de ficar indisponível. Seu horário anterior foi mantido.',409);
  if(error)throw error;
  if(isAdmin&&b.action==='edit'){
   if(!b.name?.trim()||!/^\+?[\d()\s-]{8,20}$/.test(b.phone||''))return fail('Nome ou telefone inválido.');
   await write(admin.from('bookings').update({name:b.name,phone:b.phone,service_id:selectedId,...(selectedId===booking.service_id?{}:{price_cents:service.price_cents,price_variable:service.price_variable})}).eq('id',b.id));
  }
  return finishBookingChange(admin,booking,{...booking,date:b.date,time:b.time,services:service},'rescheduled',`booking:${b.id}:rescheduled:${b.date}:${b.time}:${selectedId}`,receipt);
 }
 return fail('Ação não disponível.');
}
async function attendanceExtrasCall(user,action,id,payload){
 const admin=await privileged();
 const {data,error}=await admin.rpc('salon_attendance_extras',{_user:user.id,_action:action,_id:id,_payload:payload});
 if(error){
  if(['PGRST202','42883'].includes(error.code))return ok({error:'A baixa integrada ainda precisa ser ativada no banco.',code:'EXTRAS_DATABASE_REQUIRED'},503);
  if(error.code==='42501')return fail(error.message||'Sem acesso a estes extras.',403);
  if(error.code==='22023')return fail(error.message||'Confira os valores e o estoque.',409);
  throw error;
 }
 return ok(data);
}
async function monthlyAttendanceExtras(db,month){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||''))return fail('Selecione um mês válido.');
 const result=[];
 for(let start=0;;start+=250){
  const part=await rows(db.from('bookings').select('id,name,date,time,status,payment_status,attendance_pricing,services(name)')
    .eq('professional_id',MAIN).gte('date',month+'-01').lt('date',nextMonth(month)).not('attendance_pricing','is',null)
    .order('date').order('time').order('id').range(start,start+249));
  result.push(...part);if(part.length<250)break;
 }
 return ok(attendanceExtraReport(result));
}
async function changeAttendancePrice(booking,user,b){
 if(booking.payment_method!=='IN_PERSON'||booking.payment_status==='PAID')return fail('Pagamento já confirmado ou reservado por Pix. Não altere o valor aqui.',409);
 const hasPricing=Object.hasOwn(booking,'attendance_pricing');
 const admin=await privileged();
 let values;
 if(b.action==='paid'){
  if(booking.price_variable||booking.price_cents<=0)return fail('Defina o valor antes de confirmar o pagamento.');
  if(b.expected_cents!==booking.price_cents||(b.version??null)!==(booking.attendance_pricing?.version??null))
   return fail('O valor mudou. Atualize a agenda e confira antes de confirmar.',409);
  values={payment_status:'PAID'};
 }else if(hasPricing){
  values=attendanceValue(booking,b.action==='quote'?{service_cents:b.price_cents,version:b.version}:b,crypto.randomUUID());
  if(values.error)return fail(values.error,values.status);
 }else{
  if(b.action!=='quote'||!booking.price_variable)return fail('O registro de valor final precisa ser habilitado no banco.',409);
  if(!Number.isInteger(b.price_cents)||b.price_cents<=0||b.price_cents>maxAttendanceCents)return fail('Valor inválido.');
  values={price_cents:b.price_cents,price_variable:0};
 }
 let q=admin.from('bookings').update(values).eq('id',booking.id).eq('professional_id',booking.professional_id)
  .eq('service_id',booking.service_id).eq('payment_method','IN_PERSON').eq('payment_status',booking.payment_status)
  .eq('price_cents',booking.price_cents).eq('price_variable',booking.price_variable).neq('status','CANCELLED');
 if(hasPricing)q=booking.attendance_pricing?q.eq('attendance_pricing->>version',booking.attendance_pricing.version):q.is('attendance_pricing',null);
 const changed=await row(q.select('id'));
 if(!changed)return fail('O atendimento foi alterado. Atualize a agenda e tente novamente.',409);
 if(b.action==='paid')await notifyBooking({...booking,payment_status:'PAID'},'paid',`booking:${b.id}:paid`).catch(()=>{});
 return ok({ok:true});
}
async function upload(db,file,bucket,prefix){if(!file||!['image/jpeg','image/png','image/webp',...(bucket==='salon-receipts'?['application/pdf']:[])].includes(file.type))throw Error('Formato de arquivo inválido.');const bytes=Uint8Array.from(atob(file.base64),c=>c.charCodeAt(0));if(bytes.length>8*1024*1024)throw Error('Máximo de 8 MB por arquivo.');const key=prefix+'/'+crypto.randomUUID();await write(db.storage.from(bucket).upload(key,bytes,{contentType:file.type}));return key;}
async function managePortfolio(db,method,b){
 if(method==='GET')return ok(await portfolioPhotos(await rows(db.from('portfolio').select('*').order('sort_order'))));
 if(method==='DELETE'){
  if(typeof b.id!=='string'||!b.id)return fail('Selecione um trabalho.');
  await write(db.from('portfolio').delete().eq('id',b.id));return ok({ok:true});
 }
 if(method!=='POST'&&method!=='PATCH')return fail('Método não permitido.',405);
 const editing=method==='PATCH';
 if(editing&&(typeof b.id!=='string'||!b.id))return fail('Selecione um trabalho.');
 const id=editing?b.id:crypto.randomUUID(),existing=editing?await row(db.from('portfolio').select('id,image_key').eq('id',id)):null;
 if(editing&&!existing)return fail('Trabalho não encontrado.',404);
 const values={};
 if(b.title!==undefined||!editing){
  if(typeof b.title!=='string'||!b.title.trim()||b.title.length>100)return fail('Informe um título de até 100 caracteres.');
  values.title=b.title.trim();
 }
 if(b.category!==undefined||!editing){
  if(b.category!==undefined&&(typeof b.category!=='string'||b.category.length>60))return fail('Informe uma categoria de até 60 caracteres.');
  values.category=b.category?.trim()||'';
 }
 const alt=b.alt_text??b.alt;
 if(alt!==undefined||!editing){
  if(alt!==undefined&&(typeof alt!=='string'||alt.length>200))return fail('A descrição da imagem deve ter até 200 caracteres.');
  values.alt_text=alt?.trim()||(!editing?values.title:'');
 }
 if(b.sort_order!==undefined||!editing){
  const order=Number(b.sort_order??0);
  if(!Number.isInteger(order)||Math.abs(order)>10000)return fail('Confira a ordem de exibição.');
  values.sort_order=order;
 }
 if(editing&&b.active!==undefined) values.active=b.active===true||b.active===1||b.active==='true'||b.active==='1'?1:0;
 let plan;
 try{plan=planPortfolioMedia(b,existing?.image_key);}catch(error){return fail(error.message);}
 const added=[];let writing=false;
 try{
  if(plan)values.image_key=await savePortfolioMedia(plan,file=>upload(db,file,'salon-media',id),added);
  writing=true;
  if(editing){
   let update=db.from('portfolio').update(values).eq('id',id);
   if(plan)update=update.eq('image_key',existing.image_key);
   const saved=await row(update.select('id'));
   if(!saved)throw Error('O trabalho foi alterado em outra tela. Reabra a edição e tente de novo.');
  }else await write(db.from('portfolio').insert({id,...values}));
  return ok({ok:true,id});
 }catch(error){
  if(!writing&&added.length)try{await db.storage.from('salon-media').remove(added);}catch{/* Do not remove any pre-existing photos. */}
  throw error;
 }
}
async function privateBody(request,context){const db=context.supabase,user=await userDetails(context),url=new URL(request.path,'https://local.app'),path=url.pathname,b=request.body||{},method=request.method;const {data:isAdmin}=await db.rpc('has_role',{_user_id:user.id,_role:'admin'});
 const profile=await row(db.from('profiles').select('name,phone,email').eq('id',user.id));
 if(path!=='/api/session'&&path!=='/api/cliente/profile'&&!profileComplete(profile))return ok({error:'Complete seu perfil com nome e telefone com DDD antes de continuar.',code:'PROFILE_INCOMPLETE'},403);
 if(path.startsWith('/api/admin/')&&!isAdmin)return fail('Sua conta não tem acesso à gestão.',403);const module=apiModule(path);if(module){const settings=await config(db);if(!canUse(planFrom(settings),module))return fail('Recurso fora do plano.',403);}
 if(path==='/api/session'||path.startsWith('/api/pro/')){const pro=await professionalFor(user);if(path==='/api/session')return ok({user:{id:user.id,email:user.email,name:user.user_metadata['name']||user.user_metadata['full_name']||''},isAdmin:Boolean(isAdmin),isPlatformAdmin:canManagePlan(user,isAdmin),professional:pro?{name:pro.name,slug:pro.slug}:null});if(!pro)return fail('Sua conta não está cadastrada como profissional ativo.',403);return professionalBody(db,user,pro,path,method,b,url);}
 if(path==='/api/cliente/profile'){if(method==='GET')return ok({name:profile?.name||user.user_metadata['name']||user.user_metadata['full_name']||'',phone:profile?.phone||'',email:profile?.email||user.email||''});if(method!=='PATCH')return fail('Método não permitido.',405);if(!profileComplete(b)||b.name.length>100)return fail('Informe seu nome e um telefone válido com DDD.');const saved=await row(db.from('profiles').update({name:b.name.trim(),phone:b.phone.trim()}).eq('id',user.id).select('id'));if(!saved)return fail('Não foi possível salvar seu perfil. Tente novamente.',409);return ok({ok:true});}
 if(path==='/api/receipt-url'){const booking=await row(db.from('bookings').select('receipt_key').eq('id',b.id));if(!booking?.receipt_key)return fail('Comprovante não encontrado.',404);const admin=await privileged();const {data,error}=await admin.storage.from('salon-receipts').createSignedUrl(booking.receipt_key,120);if(error)throw error;return ok({url:data.signedUrl});}
 if(path==='/api/bookings'&&method==='POST')return reserve(db,user,b);
 if(path==='/api/cliente/notifications'){
  if(method==='GET')return ok(await getClientBookingNotices(await privileged(),user.id));
  if(method!=='PATCH')return fail('Método não permitido.',405);
  if(!validReceiptKey(b.id))return fail('Selecione uma notificação válida.');
  const item=await markClientBookingNotice(await privileged(),user.id,b.id);
  return item?ok({ok:true,item}):fail('Notificação não encontrada.',404);
 }
 if(path==='/api/cliente/bookings/availability'){
  if(method!=='GET')return fail('Método não permitido.',405);
  const id=url.searchParams.get('id'),date=url.searchParams.get('date');
  if(!id||!validDate(date))return fail('Confira a data.');
  const own=await row(db.from('bookings').select('id,service_id').eq('id',id).eq('user_sub',user.id).neq('status','CANCELLED'));
  if(!own)return fail('Agendamento não encontrado.',404);
  return ok({times:await availability(db,own.service_id,date,await config(db),own.id)});
 }
 if(path==='/api/cliente/bookings'){
  if(method==='GET'){
   const own=await rows(db.from('bookings').select('id,date,time,created_at,status,price_cents,price_variable,service_id,professional_id,payment_method,payment_status,services(name,duration_min)').eq('user_sub',user.id).order('date',{ascending:false}).order('time',{ascending:false}).limit(200));
   return ok(own.map(({services,...booking})=>({...booking,service_name:services?.name,duration_min:services?.duration_min})));
  }
  return changeBooking(db,user,b,false);
 }
 if(path==='/api/cliente/orders'){if(method==='POST')return checkout(b,db,user);return ok(await salesWithItems(db,user.id));}
 if(path==='/api/cliente/pix'){const booking=await row(db.from('bookings').select('*').eq('id',url.searchParams.get('id')).eq('user_sub',user.id).eq('payment_method','PIX'));if(!booking)return fail('Reserva não encontrada.',404);const settings=await config(db);if(!settings.pix)return fail('Dados Pix ainda não configurados.',503);return ok({code:pixPayload(settings.pix.key,settings.pix.name,settings.pix.city,booking.price_cents,booking.id),amount:booking.price_cents,key:settings.pix.key,name:settings.pix.name,expiresAt:booking.payment_status==='AWAITING_PAYMENT'?new Date(Date.parse(booking.created_at)+900000).toISOString():null});}
 if(path==='/api/cliente/receipt'){b.id=b.id||b.booking;const booking=await row(db.from('bookings').select('*').eq('id',b.id).eq('user_sub',user.id));if(!booking||booking.status==='CANCELLED')return fail('Reserva não encontrada.',404);if(booking.payment_method!=='PIX'||booking.payment_status==='PAID')return fail('Comprovante não disponível.',409);const key=await upload(db,b.receipt||b.file,'salon-receipts',user.id);const admin=await privileged();await write(admin.from('bookings').update({receipt_key:key,payment_status:'REVIEW'}).eq('id',b.id).eq('user_sub',user.id));return ok({ok:true});}
 if(path==='/api/chat/bookings'){
  if(method!=='PATCH')return fail('Método não permitido.',405);
  if(!['cancel','reschedule'].includes(b.action)||!b.expected_date||!b.expected_time||!validReceiptKey(b.receipt_key))return fail('Confirme o horário a alterar.');
  return changeBooking(db,user,b,false,{key:b.receipt_key,waitUntil:context.waitUntil});
 }
 if(path==='/api/admin/chat/reschedules')return fail('O reagendamento agora é feito pelo cliente, ao selecionar um horário disponível.',410);
 if(path==='/api/admin/chat/bookings'){
  const sub=method==='GET'?url.searchParams.get('sub'):b.sub;
  if(typeof sub!=='string'||!sub.length||sub.length>100)return fail('Selecione a conversa.');
  const scoped=()=>db.from('bookings').select('id,service_id,date,time,created_at,status,payment_status,services(name)').eq('user_sub',sub).eq('professional_id',MAIN);
  if(method==='GET'){
   const id=url.searchParams.get('id'),date=url.searchParams.get('date');
   if(id){
    if(!validDate(date))return fail('Confira a data.');
    const own=await row(scoped().eq('id',id).neq('status','CANCELLED'));
    if(!own||salonTimeStamp(own.date,own.time)<=Date.now())return fail('Agendamento futuro não encontrado nesta conversa.',404);
    return ok({times:await availability(db,own.service_id,date,await config(db),own.id)});
   }
   const upcoming=await rows(scoped().neq('status','CANCELLED').gte('date',dayInSalon()).order('date').order('time').limit(50));
   return ok(upcoming.filter(item=>salonTimeStamp(item.date,item.time)>Date.now()).map(({services,...item})=>({...item,service_name:services?.name})));
  }
  if(method!=='PATCH')return fail('Método não permitido.',405);
  if(!['cancel','reschedule'].includes(b.action)||!b.expected_date||!b.expected_time||!validReceiptKey(b.receipt_key))return fail('Confirme o horário a alterar.');
  return changeBooking(db,user,b,true,{key:b.receipt_key,sub,waitUntil:context.waitUntil});
 }
 if(path==='/api/chat'||path==='/api/admin/chat'){
  const ownerChat=isAdmin&&path==='/api/admin/chat', sub=ownerChat?(b.sub||url.searchParams.get('sub')):user.id;
  if(method==='GET'&&!sub){const [profiles,own,talks]=await Promise.all([rows(db.from('profiles').select('id,name,email')),rows(db.from('bookings').select('user_sub').eq('professional_id',MAIN)),rows(db.from('messages').select('user_sub'))]);const mine=new Set([...own,...talks].map(v=>v.user_sub));const proUsers=new Set((await rows(db.from('professionals').select('user_id'))).map(v=>v.user_id));return ok(profiles.filter(p=>!proUsers.has(p.id)&&mine.has(p.id)).map(p=>({...p,sub:p.id,latest:''})));}
  if(method==='GET')return ok(await labelBookingReceipts((await rows(db.from('messages').select('id,body,created_at,sender').eq('user_sub',sub).not('body','like',clientNoticePattern).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100))).reverse(),sub));
  if(method!=='POST')return fail('Método não permitido.',405);
  if(!sub||typeof b.body!=='string'||!b.body.trim()||b.body.length>2000||(b.message_id!==undefined&&(typeof b.message_id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(b.message_id))))return fail('Mensagem inválida.');
  if(!ownerChat&&bookingIntentKind(b.body)==='reschedule')return ok({error:'Escolha a nova data e o horário para reagendar.',code:'PICK_RESCHEDULE_SLOT'},409);
  const message={id:b.message_id||crypto.randomUUID(),user_sub:sub,sender:ownerChat?'OWNER':'CLIENT',body:b.body.trim(),created_at:now()};
  // Only the saved message in this conversation can cause notifications. Ignore exact retries.
  const fields='id,sender,body,created_at';
  const inserted=await row(db.from('messages').upsert(message,{onConflict:'id',ignoreDuplicates:true}).select(fields));
  const saved=inserted||await row(db.from('messages').select(fields).eq('id',message.id).eq('user_sub',sub).eq('sender',message.sender));
  if(!saved||saved.body!==message.body)return fail('Não foi possível confirmar esta mensagem.',409);
  const delivery=notifyChat(sub,saved.id,saved.sender).catch(error=>console.error('Chat notification failed',error?.code||'delivery'));
  if(context.waitUntil){try{context.waitUntil(delivery);}catch{await delivery;}}else await delivery;
  return ok({ok:true,message:saved},201);
 }
 if(path==='/api/push/status'){
  if(method!=='POST')return fail('Método não permitido.',405);
  if(typeof b.endpoint!=='string'||!b.endpoint||b.endpoint.length>4096)return fail('Dispositivo inválido.');
  const publicKey=pushPublicKey();if(!publicKey)return ok({configured:false,registered:false});
  const device=await row(db.from('push_subscriptions').select('endpoint').eq('endpoint',b.endpoint).eq('user_sub',user.id));
  return ok({configured:true,registered:Boolean(device),publicKey});
 }
 if(path==='/api/push'){
  if(method==='GET')return ok({publicKey:pushPublicKey()});
  if(method==='DELETE'){await write(db.from('push_subscriptions').delete().eq('endpoint',b.endpoint).eq('user_sub',user.id));return ok({ok:true});}
  if(method!=='POST')return fail('Método não permitido.',405);
  if(!pushPublicKey())return fail('O envio de push ainda não está configurado no servidor.',503);
  if(typeof b.endpoint!=='string'||!b.endpoint.startsWith('https://')||!b.keys?.p256dh||!b.keys?.auth)return fail('Dispositivo inválido.');
  const endpoint=new URL(b.endpoint);if(!['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns.windows.com'].some(domain=>endpoint.hostname===domain||endpoint.hostname.endsWith('.'+domain)))return fail('Serviço de notificações não reconhecido.');
  await write(db.from('push_subscriptions').upsert({endpoint:b.endpoint,user_sub:user.id,p256dh:b.keys.p256dh,auth:b.keys.auth,created_at:now()}));
  if(!(await row(db.from('push_subscriptions').select('endpoint').eq('endpoint',b.endpoint).eq('user_sub',user.id))))return fail('Não foi possível confirmar o registro deste aparelho.',409);
  return ok({ok:true});
 }
 if(path==='/api/privacy-consent'){if(!['push_opt_in','push_opt_out'].includes(b.action))return fail('Consentimento inválido.');const admin=await privileged();await write(admin.from('settings').upsert({key:'privacy_consent:'+user.id,value:JSON.stringify({action:b.action,privacyVersion:b.privacyVersion,at:now()})}));return ok({ok:true});}
 if(!isAdmin)return fail('Recurso não encontrado.',404);
 if(path==='/api/admin/plan'){if(method==='GET'){const settings=await config(db);return ok({plan:planFrom(settings),canManagePlan:canManagePlan(user,isAdmin)});}if(!canManagePlan(user,isAdmin))return fail('Somente o administrador da plataforma pode alterar o plano. Solicite um upgrade.',403);if(method!=='PUT')return fail('Método não permitido.',405);if(!isPlan(b.plan))return fail('Plano inválido.');return saveConfig(db,'plan',b.plan);}
 if(path==='/api/admin/services/samples'&&method==='POST'){if(!canManagePlan(user,isAdmin))return fail('Somente a administração da plataforma pode carregar serviços de exemplo.',403);const theme=isTheme(b.theme)?b.theme:'geral';const list=themes[theme].samples.map((v,i)=>({id:`svc-${theme}-${i+1}`,name:v.name,description:v.description,icon:v.icon,duration_min:v.duration_min,price_cents:v.price_variable?0:v.price_cents,price_variable:v.price_variable?1:0,allow_in_person_payment:1,active:1}));await write(db.from('services').upsert(list));return ok({ok:true,count:list.length});}
 if(path==='/api/admin/services'||path.startsWith('/api/admin/services/')){const id=path.split('/')[4];if(method==='GET')return ok(await rows(db.from('services').select('*').eq('professional_id',MAIN).order('name')));if(method==='POST'){if(!goodService(b))return fail('Informe nome, duração em blocos de 15 minutos e preço válidos.');await write(db.from('services').insert({id:crypto.randomUUID(),name:b.name.trim(),description:b.description||null,icon:b.icon||'scissors',duration_min:b.duration_min,price_cents:b.price_cents,price_variable:b.price_variable?1:0,allow_in_person_payment:b.price_variable||b.allow_in_person_payment?1:0}));return ok({ok:true},201);}if(method==='PATCH'&&id){const values={};for(const k of ['name','description','icon','duration_min','interleaved_blocks','price_cents'])if(b[k]!==undefined)values[k]=k==='interleaved_blocks'?(b[k]?JSON.stringify(b[k]):null):b[k];for(const k of ['active','price_variable','allow_in_person_payment'])if(b[k]!==undefined)values[k]=b[k]?1:0;if(b.duration_min!==undefined&&(!Number.isInteger(b.duration_min)||b.duration_min<15||b.duration_min>480||b.duration_min%15!==0))return fail('Duração inválida.');if(b.price_cents!==undefined&&(!Number.isInteger(b.price_cents)||b.price_cents<0||b.price_cents>maxAttendanceCents))return fail('Preço inválido.');await write(db.from('services').update(values).eq('id',id));return ok({ok:true});}if(method==='DELETE'&&id){await write(db.from('services').update({active:0}).eq('id',id));return ok({ok:true});}}
 const settingKeys={'/api/admin/settings':'schedule','/api/admin/rules':'booking_rules','/api/admin/closed-interval':'closed_interval','/api/admin/pix':'pix','/api/admin/profile':'barber_profile','/api/admin/brand':'installation_brand','/api/admin/license':'installation_license'};
 if(settingKeys[path]){const key=settingKeys[path];if(key==='installation_license'&&!canManagePlan(user,isAdmin))return fail('Somente a administração da plataforma pode acessar a configuração da licença.',403);const settings=await config(db);const fallbacks={schedule:{},booking_rules:parseBookingRules(null),closed_interval:parseClosedInterval(null),pix:{key:'',name:'',city:''},barber_profile:{name:defaults.name,bio:defaults.bio,yearsExperience:defaults.yearsExperience},installation_brand:defaults,installation_license:{installationId:'agendaai-template',plan:'agenda',status:'ACTIVE',templateVersion:1}};if(method==='GET')return ok(settings[key]||fallbacks[key]);
  if(key==='installation_brand'){
    if(method!=='PUT')return fail('Método não permitido.',405);
    const currentTheme=(settings[key]||fallbacks[key]).theme;
    const theme=b.theme===undefined?currentTheme:b.theme;
    if(theme!==currentTheme){
      if(!canManagePlan(user,isAdmin))return fail('Somente a administração da plataforma pode alterar o tema.',403);
      if(!isTheme(theme))return fail('Tema inválido.');
    }
    return saveConfig(db,key,{...b,theme});
  }
  if(key==='barber_profile'){
    const {name,bio,yearsExperience}=b;
    return saveConfig(db,key,{name,bio,yearsExperience});
  }
  if(key==='schedule'&&!validSchedule(b))return fail('Horários inválidos.');if(key==='closed_interval'&&!validClosedInterval(b))return fail('Intervalo inválido.');if(key==='booking_rules'&&(!Number.isInteger(b.minHours)||b.minHours<0||b.minHours>168||!Number.isInteger(b.maxDays)||b.maxDays<1||b.maxDays>365||!Number.isInteger(b.cancelHours)||b.cancelHours<0||b.cancelHours>168))return fail('Confira os limites da agenda.');if(key==='pix'&&(!b.key?.trim()||b.key.length>77||!b.name?.trim()||b.name.length>25||!b.city?.trim()||b.city.length>15))return fail('Informe chave, nome e cidade Pix válidos.');return saveConfig(db,key,b);}
 if(path==='/api/admin/manual-bookings'&&method==='POST')return reserve(db,user,{...b,payment_method:'IN_PERSON'},true);
 if(path==='/api/admin/professionals/domain-request'){
  if(method!=='POST')return fail('Método não permitido.',405);
  if(!validReceiptKey(b.id))return fail('Selecione um profissional.');
  const pro=await row(db.from('professionals').select('id,slug,name,custom_domain').eq('id',b.id));
  if(!pro)return fail('Profissional não encontrado.',404);
  return requestProfessionalDomain(pro,b);
 }
 if(path==='/api/admin/professionals')return professionalsAdmin(db,b,method,canManagePlan(user,isAdmin));
 if(path==='/api/admin/bookings/extras'){
  if(method!=='GET')return fail('Método não permitido.',405);
  return attendanceExtrasCall(user,'catalog','',{});
 }
 if(path==='/api/admin/finance/extras'){
  if(method!=='GET')return fail('Método não permitido.',405);
  return monthlyAttendanceExtras(db,url.searchParams.get('month'));
 }
 if(path==='/api/admin/bookings'){if(method==='GET')return ok(await bookings(db,url.searchParams.get('month'),MAIN));if(method==='PATCH'){const own=await row(db.from('bookings').select('id').eq('id',b.id).eq('professional_id',MAIN));if(!own)return fail('Agendamento não encontrado.',404);return changeBooking(db,user,b,true);}if(method==='DELETE'){const id=url.searchParams.get('id'),booking=await row(db.from('bookings').select('status').eq('id',id));if(booking?.status!=='CANCELLED')return fail('Apenas reservas canceladas podem ser removidas.');const admin=await privileged();await write(admin.from('bookings').delete().eq('id',id));return ok({ok:true});}}
 if(path==='/api/admin/blocks'){const date=url.searchParams.get('date')||b.date;if(!validDate(date))return fail('Data inválida.');if(method==='GET')return ok(await rows(db.from('blocked_slots').select('slot,reason').eq('date',date).eq('professional_id',MAIN).order('slot')));if(method==='DELETE'){const slots=b.slots||[b.slot];if(!slots.length||slots.length>48||slots.some(s=>!/^([01]\d|2[0-3]):(00|15|30|45)$/.test(s)))return fail('Intervalo inválido.');await write(db.from('blocked_slots').delete().eq('date',date).eq('professional_id',MAIN).in('slot',slots));return ok({ok:true});}if(!/^([01]\d|2[0-3]):(00|15|30|45)$/.test(b.start||'')||!/^([01]\d|2[0-3]):(00|15|30|45)$/.test(b.end||'')||b.start>=b.end)return fail('Intervalo inválido.');const duration=(Number(b.end.slice(0,2))*60+Number(b.end.slice(3)))-(Number(b.start.slice(0,2))*60+Number(b.start.slice(3)));if(duration>720)return fail('Intervalo muito longo.');const admin=await privileged();await write(admin.rpc('salon_block_interval',{_user:user.id,_date:date,_slots:occupiedSlotsFor(b.start,duration),_old:method==='PUT'?b.oldSlots:null}));return ok({ok:true});}
 if(path==='/api/admin/payments'){if(!['PAID','REJECTED'].includes(b.status))return fail('Situação inválida.');const admin=await privileged();const changed=await rows(admin.from('bookings').update({payment_status:b.status}).eq('id',b.id).eq('payment_method','PIX').neq('status','CANCELLED').in('payment_status',['REVIEW','REJECTED']).not('receipt_key','is',null).select('id'));if(changed.length){const booking=await row(admin.from('bookings').select('*,services(name)').eq('id',b.id));if(booking)await notifyBooking(booking,b.status==='PAID'?'paid':'rejected',`booking:${b.id}:payment:${b.status}`).catch(()=>{});return ok({ok:true});}return fail('Comprovante não disponível.',409);}
 if(path==='/api/admin/store'){if(method==='GET')return ok({products:await photos(db,await rows(db.from('products').select('*').order('name'))),orders:await salesWithItems(db)});if(method==='DELETE'){await write(db.from('products').update({active:0}).eq('id',b.id));return ok({ok:true});}if(b.visibility_only==='true'){await write(db.from('products').update({active:b.active==='true'||b.active==='1'?1:0}).eq('id',b.id));return ok({ok:true});}const price=Number(b.price_cents),stock=Number(b.stock);if(!b.name?.trim()||b.name.length>100||!Number.isInteger(price)||price<0||!Number.isInteger(stock)||stock<0)return fail('Confira nome, preço e estoque.');const files=b.images||(b.image?[b.image]:[]);
 if(!Array.isArray(files)||files.length>8)return fail('Máximo de 8 imagens por envio.');
 for(const file of files){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||typeof file.base64!=='string'||!file.base64)return fail('Formato de foto inválido. Use JPG, PNG ou WebP.');
  if(file.base64.length>4*Math.ceil(8*1024*1024/3))return fail('Máximo de 8 MB por foto.');
 }
 const id=b.id||crypto.randomUUID(),values={name:b.name.trim(),description:b.description||'',price_cents:price,stock,minimum_stock:Number(b.minimum_stock)||0,unit_cost_cents:Number(b.unit_cost_cents)||0,allow_preorder:b.allow_preorder==='true'||b.allow_preorder==='1'?1:0,active:b.active==='false'||b.active==='0'?0:1,updated_at:now()};if(method==='POST')await write(db.from('products').insert({id,...values,created_at:now()}));else{if(b.expected_stock!==undefined){const p=await row(db.from('products').select('stock').eq('id',id));if(p?.stock!==Number(b.expected_stock))return fail('O estoque mudou. Atualize a página.',409);}await write(db.from('products').update(values).eq('id',id));}for(const [index,file] of files.entries()){const key=await upload(db,file,'salon-media',id);await write(db.from('product_images').insert({id:crypto.randomUUID(),product_id:id,image_key:key,sort_order:index}));}return ok({ok:true,id});}
 if(path==='/api/admin/store/orders'){if(method==='GET')return ok(await salesWithItems(db));const admin=await privileged();await write(admin.rpc('salon_order_update',{_user:user.id,_id:b.id,_status:b.status||null,_payment:b.payment_status||null}));return ok({ok:true});}
 if(path==='/api/admin/inventory'){if(method==='GET')return ok({products:await rows(db.from('products').select('*').order('name')),movements:await rows(db.from('stock_movements').select('*,products(name)').order('created_at',{ascending:false}).limit(100))});if(!Number.isInteger(b.quantity)||b.quantity<0||!['PURCHASE','LOSS','COUNT'].includes(b.kind)||typeof b.note!=='string'||b.note.trim().length<3)return fail('Confira quantidade e motivo.');const admin=await privileged();await write(admin.rpc('salon_inventory',{_user:user.id,_product:b.product_id,_kind:b.kind==='PURCHASE'?'ENTRY':b.kind==='COUNT'?'ADJUST':b.kind,_quantity:b.quantity,_cost:b.unit_cost_cents||0,_note:b.note,_request:b.request_key}));return ok({ok:true});}
 if(path==='/api/admin/finance')return finance(db,user,b,method,url.searchParams.get('month'));
 if(path==='/api/admin/supplies')return supplies(db,user,b,method);
 if(path==='/api/admin/portfolio')return managePortfolio(db,method,b);
 if(path==='/api/admin/notifications'){
  const canConfigure=canManagePlan(user,isAdmin);
  if(method==='GET'){
   const fields=canConfigure?'*':'id,title,body,link,read_at,created_at,email_status';
   const items=await rows(db.from('owner_notifications').select(fields).not('id','like',domainRequestPattern).order('created_at',{ascending:false}).limit(200));
   const feed={items,unread:items.filter(i=>!i.read_at).length,total:items.length,readCount:items.filter(i=>i.read_at).length,hasMore:false};
   if(!canConfigure)return ok(feed);
   const settings=await config(db);
   return ok({...feed,pendingEmails:items.filter(i=>i.email_status==='PENDING').length,settings:settings.owner_notifications||{from:'',to:''},apiKeyConfigured:Boolean(process.env['RESEND_API_KEY']),webhookConfigured:Boolean(process.env['RESEND_WEBHOOK_SECRET'])});
  }
  if(method==='PUT'){if(!canConfigure)return fail('Somente a administração da plataforma pode configurar o envio de e-mails.',403);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.to||'')||typeof b.from!=='string'||b.from.length>254||!b.from.includes('@'))return fail('Confira remetente e destinatário.');return saveConfig(db,'owner_notifications',b);}if(method==='PATCH'){
   const markAll=b.all===true;
   if(!markAll&&(typeof b.id!=='string'||!b.id.trim()||b.id.length>300))return fail('Selecione um aviso válido.');
   // Shared salon inbox: only the verified salon admin can reach this branch.
   const inbox=await privileged(),readAt=now();
   let update=inbox.from('owner_notifications').update({read_at:readAt},{count:'exact'}).not('id','like',domainRequestPattern).is('read_at',null);
   if(!markAll)update=update.eq('id',b.id);
   const {error,count}=await update;if(error)throw error;
   if(!markAll&&!count){
    const existing=await row(inbox.from('owner_notifications').select('id,read_at').not('id','like',domainRequestPattern).eq('id',b.id));
    if(!existing)return fail('Aviso não encontrado.',404);
    if(!existing.read_at)return fail('Não foi possível salvar a leitura.',409);
    return ok({ok:true,readAt:existing.read_at,updated:0});
   }
   return ok({ok:true,readAt,updated:count||0});
  }if(method==='DELETE'){let q=db.from('owner_notifications').delete().not('id','like',domainRequestPattern);if(b.read)q=q.not('read_at','is',null);else if(Array.isArray(b.ids)&&b.ids.length<=100)q=q.in('id',b.ids);else return fail('Selecione as notificações.');await write(q);return ok({ok:true,deleted:0});}}
 return fail('Este recurso ainda aguarda a adaptação do projeto original.',501);
}
export async function privateDispatch(request,context){try{return await privateBody(request,context);}catch(error){console.error('Salon action failed',error?.code||'request');return fail(error instanceof Error&&!error.code?error.message:'Não foi possível concluir. Confira os dados e tente novamente.',409);}}
function field(id,value){return id+String(value.length).padStart(2,'0')+value;}
function pixPayload(key,name,city,cents,id){let data=field('00','01')+field('26',field('00','BR.GOV.BCB.PIX')+field('01',key))+field('52','0000')+field('53','986')+field('54',(cents/100).toFixed(2))+field('58','BR')+field('59',name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').slice(0,25))+field('60',city.normalize('NFD').replace(/[\u0300-\u036f]/g,'').slice(0,15))+field('62',field('05',id.replace(/-/g,'').slice(0,25)))+'6304';let crc=0xffff;for(const char of data){crc^=char.charCodeAt(0)<<8;for(let i=0;i<8;i++)crc=crc&0x8000?(crc<<1)^0x1021:crc<<1;}return data+(crc&0xffff).toString(16).toUpperCase().padStart(4,'0');}
async function salesWithItems(db,userId){
 let query=db.from('product_sales').select(userId?'id,status,payment_method,payment_status,total_cents,created_at':'*').order('created_at',{ascending:false}).limit(100);
 if(userId)query=query.eq('user_sub',userId);
 const sales=await rows(query);
 if(!sales.length)return [];
 const items=await rows(db.from('product_sale_items').select('*').in('sale_id',sales.map(s=>s.id)));
 return sales.map(s=>({...s,items:items.filter(i=>i.sale_id===s.id)}));
}
async function checkout(b,db,user){if(!b||!Array.isArray(b.items)||!b.items.length||b.items.length>20||!['PIX','PICKUP'].includes(b.payment_method)||!b.customer_name?.trim()||b.customer_name.length>100||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.customer_email||'')||!/^\+?[\d()\s.-]{8,20}$/.test(b.customer_phone||''))return fail('Confira o pedido e os dados para retirada.');const unique=new Set();for(const item of b.items){if(!item.product_id||unique.has(item.product_id)||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>20)return fail('Confira as quantidades.');unique.add(item.product_id);}if(!/^[\da-f-]{36}$/i.test(b.request_id||''))return fail('Pedido inválido.');const settings=await config(db);if(b.payment_method==='PIX'&&!settings.pix)return fail('O Pix ainda não está configurado. Escolha pagamento na retirada.',503);const admin=await privileged();const {data,error}=await admin.rpc('salon_checkout',{_user:user?.id||null,_request:b.request_id,_name:b.customer_name.trim(),_email:b.customer_email.trim().toLowerCase(),_phone:b.customer_phone.trim(),_method:b.payment_method,_items:b.items});if(error)return fail('O estoque mudou. Confira as quantidades e tente novamente.',409);return ok({...data,ok:true,pix_code:b.payment_method==='PIX'?pixPayload(settings.pix.key,settings.pix.name,settings.pix.city,data.total_cents,data.id):null},201);}
async function finance(db,user,b,method,month){if(method==='POST'){if(b.action==='void'){const entry=await row(db.from('cash_entries').select('*').eq('id',b.id));if(!entry||entry.source_key)return fail('Esse lançamento não pode ser anulado.');if(!b.note?.trim())return fail('Informe o motivo.');await write(db.from('cash_entries').update({voided_at:now(),void_reason:b.note}).eq('id',b.id));return ok({ok:true});}const amount=Math.round(Number(String(b.amount).replace(',','.'))*100);if(!['IN','OUT'].includes(b.kind)||!Number.isInteger(amount)||amount<=0||!validDate(b.date)||!b.category?.trim()||!b.note?.trim())return fail('Confira valor, data, categoria e observação.');await write(db.from('cash_entries').insert({id:b.id||crypto.randomUUID(),kind:b.kind,amount_cents:amount,date:b.date,category:b.category,note:b.note,actor:user.id,created_at:now()}));return ok({ok:true});}if(!/^\d{4}-\d{2}$/.test(month||''))return fail('Mês inválido.');const bs=await bookings(db,month,MAIN),entries=await rows(db.from('cash_entries').select('*').gte('date',month+'-01').lt('date',nextMonth(month)).order('date',{ascending:false}));return ok({total:bs.length,paid_cents:bs.filter(b=>b.payment_status==='PAID').reduce((s,b)=>s+b.price_cents,0),pending_cents:bs.filter(b=>b.status!=='CANCELLED'&&b.payment_status!=='PAID').reduce((s,b)=>s+b.price_cents,0),cancelled:bs.filter(b=>b.status==='CANCELLED').length,receipts_to_review:bs.filter(b=>b.payment_status==='REVIEW').length,entries,income_cents:entries.filter(e=>e.kind==='IN'&&!e.voided_at).reduce((s,e)=>s+e.amount_cents,0),expense_cents:entries.filter(e=>e.kind==='OUT'&&!e.voided_at).reduce((s,e)=>s+e.amount_cents,0),margins:[]});}
async function supplies(db,user,b,method){if(method==='GET')return ok({supplies:await rows(db.from('supplies').select('*').order('name')),recipes:(await rows(db.from('service_supplies').select('*,supplies(name,unit),services(name)'))).map(r=>({...r,name:r.supplies?.name,unit:r.supplies?.unit})),services:await rows(db.from('services').select('*').eq('professional_id',MAIN)),bookings:await bookings(db,undefined,MAIN),movements:await rows(db.from('supply_movements').select('*').order('created_at',{ascending:false}).limit(100))});if(b.action==='create'){if(!b.name?.trim()||!['ml','g','un'].includes(b.unit))return fail('Confira nome e unidade.');await write(db.from('supplies').insert({id:b.id||crypto.randomUUID(),name:b.name,unit:b.unit,unit_cost_cents:Math.round(Number(b.cost)*100)||0,minimum_milli:Math.round(Number(b.minimum)*1000)||0,updated_at:now()}));return ok({ok:true});}if(b.action==='recipe'){const quantity=Math.round(Number(b.quantity)*1000);if(!Number.isInteger(quantity)||quantity<=0)return fail('Quantidade inválida.');await write(db.from('service_supplies').upsert({id:crypto.randomUUID(),service_id:b.service_id,supply_id:b.supply_id,quantity_milli:quantity},{onConflict:'service_id,supply_id'}));return ok({ok:true});}if(b.action==='remove_recipe'){await write(db.from('service_supplies').delete().eq('id',b.id));return ok({ok:true});}if(['move','complete','undo'].includes(b.action)){const admin=await privileged();await write(admin.rpc('salon_supply_action',{_user:user.id,_body:b}));return ok({ok:true});}return fail('Ação inválida.');}

async function professionalFor(user){const admin=await privileged();let pro=await row(admin.from('professionals').select('*').eq('user_id',user.id));if(!pro&&user.email_confirmed_at&&user.email){const invited=await row(admin.from('professionals').select('*').is('user_id',null).eq('invite_email',user.email.toLowerCase()));if(invited){await write(admin.from('professionals').update({user_id:user.id}).eq('id',invited.id).is('user_id',null));pro={...invited,user_id:user.id};}}return pro?.active?pro:null;}
export function validProfessional(b){return typeof b?.name==='string'&&b.name.trim().length>=2&&b.name.length<=80&&slugOk(b.slug)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.invite_email||'')&&b.invite_email.length<=254;}
async function requestProfessionalDomain(pro,b){
 const desired=domainName(b.domain??'');
 if(desired===null)return fail('Informe apenas o domínio desejado, por exemplo www.seudominio.com.br.');
 if(desired&&desired===pro.custom_domain)return fail('Esse domínio já está cadastrado nesta página.',409);
 const request=await submitProfessionalDomainRequest(await privileged(),pro,desired,sendEmail);
 if(!request)return fail('Não foi possível confirmar o pedido.',409);
 return ok({ok:true,request});
}
async function professionalsAdmin(db,b,method,developer){
 if(method==='GET'){
  const profiles=await rows(db.from('professionals').select('id,slug,name,invite_email,user_id,custom_domain,active,created_at').order('created_at'));
  const requests=profiles.length?await professionalDomainRequests(await privileged(),profiles.map(p=>p.id)):{};
  return ok(profiles.map(p=>({...p,domainRequest:requests[p.id]||null})));
 }
 if(method==='POST'){
  if(b.custom_domain)return fail('O domínio próprio é configurado pelo desenvolvedor.',403);
  const v={name:b?.name?.trim(),slug:String(b?.slug||'').trim().toLowerCase(),invite_email:String(b?.invite_email||'').trim().toLowerCase()};
  if(!validProfessional(v))return fail('Informe nome, e-mail e um endereço com letras minúsculas, números ou hífen.');
  const {error}=await db.from('professionals').insert({...v,active:false});
  if(error)return fail(error.code==='23505'?'Esse endereço ou e-mail já está em uso.':'Não foi possível cadastrar.',409);
  return ok({ok:true},201);
 }
 if(method==='PATCH'){
  if(!validReceiptKey(b.id))return fail('Profissional inválido.');
  if(b.custom_domain!==undefined){
   if(!developer)return fail('Somente o desenvolvedor pode configurar o domínio próprio.',403);
   if(typeof b.active==='boolean')return fail('Salve a configuração do domínio separadamente.');
   const d=domainName(b.custom_domain??'');
   if(d===null)return fail('Domínio inválido.');
   if(d&&b.dns_ready!==true)return fail('Configure o DNS e vincule o domínio na hospedagem antes de salvá-lo.');
   const admin=await privileged();
   const {data,error}=await admin.from('professionals').update({custom_domain:d||null}).eq('id',b.id).select('id').maybeSingle();
   if(error)return fail(error.code==='23505'?'Esse domínio já está em uso.':'Não foi possível salvar o domínio.',409);
   if(!data)return fail('Profissional não encontrado.',404);
   if(d)await resolveProfessionalDomainRequest(admin,b.id).catch(error=>console.error('Domain request status not updated',error?.code||'write'));
   return ok({ok:true});
  }
  if(typeof b.active!=='boolean')return fail('Nenhuma alteração informada.');
  await write(db.from('professionals').update({active:b.active}).eq('id',b.id));return ok({ok:true});
 }
 return fail('Método não permitido.',405);
}
async function professionalBody(db,user,pro,path,method,b,url){const pid=pro.id;
 if(path==='/api/pro/domain-request'){
  if(method==='GET')return ok({domain:pro.custom_domain||'',request:await professionalDomainRequest(await privileged(),pid)});
  if(method==='POST')return requestProfessionalDomain(pro,b);
  return fail('Método não permitido.',405);
 }
 if(path==='/api/pro/profile'){if(method==='GET')return ok({name:pro.name,bio:pro.bio,whatsapp:pro.whatsapp,slug:pro.slug,schedule:pro.schedule||{}});if(b.custom_domain!==undefined)return fail('Somente o desenvolvedor pode configurar o domínio próprio.',403);const values={};if(b.name!==undefined){if(typeof b.name!=='string'||b.name.trim().length<2||b.name.length>80)return fail('Nome inválido.');values.name=b.name.trim();}if(b.bio!==undefined){if(typeof b.bio!=='string'||b.bio.length>600)return fail('Apresentação muito longa.');values.bio=b.bio;}if(b.whatsapp!==undefined){if(typeof b.whatsapp!=='string'||!/^\d{0,15}$/.test(b.whatsapp))return fail('WhatsApp inválido: use só números com DDI e DDD.');values.whatsapp=b.whatsapp;}if(b.schedule!==undefined){if(!validSchedule(b.schedule))return fail('Horários inválidos.');values.schedule=b.schedule;}await write(db.from('professionals').update(values).eq('id',pid));return ok({ok:true});}
 if(path==='/api/pro/services'){if(method==='GET')return ok(await rows(db.from('services').select('*').eq('professional_id',pid).order('name')));if(method==='POST'){if(!goodService(b))return fail('Informe nome, duração em blocos de 15 minutos e preço válidos.');await write(db.from('services').insert({id:crypto.randomUUID(),professional_id:pid,name:b.name.trim(),description:b.description||null,icon:b.icon||'scissors',duration_min:b.duration_min,price_cents:b.price_cents,price_variable:b.price_variable?1:0,allow_in_person_payment:1}));return ok({ok:true},201);}if(method==='PATCH'){await write(db.from('services').update({active:b.active?1:0}).eq('id',b.id).eq('professional_id',pid));return ok({ok:true});}}
 if(path==='/api/pro/bookings'){if(method==='GET')return ok(await bookings(db,url.searchParams.get('month'),pid));if(method==='PATCH'){const own=await row(db.from('bookings').select('id').eq('id',b.id).eq('professional_id',pid));if(!own)return fail('Agendamento não encontrado.',404);return changeBooking(db,user,b,true);}}
 return fail('Recurso não encontrado.',404);}
