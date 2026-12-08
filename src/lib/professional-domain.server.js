import platform from '@/imported/config/platform.json';
import defaults from '@/imported/config/brand.json';

const prefix='domain-request:';
export const domainRequestPattern=prefix+'%';
const fields='id,body,created_at,read_at,email_status,email_attempts,last_attempt_at';
export const domainRequestId=id=>prefix+id;
const mainHost=new URL(defaults.siteUrl).hostname.replace(/^www\./,'').toLowerCase();
export function domainName(value) {
    if(typeof value!=='string')return null;
    const name=value.trim().toLowerCase().replace(/\.$/,'');
    if(!name)return '';
    if(name.length>253||!name.includes('.')||!/[a-z]{2,}$/.test(name))return null;
    if(name===mainHost||name.endsWith('.'+mainHost)||/(^|\.)(lovable\.app|lovableproject\.com|lovable\.dev|agendaaipro\.com\.br|local)$/.test(name))return null;
    return name.split('.').every(part=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))?name:null;
}
function decode(record){
    try {
        const value=JSON.parse(record.body);
        return value?.professionalId&&record.id===domainRequestId(value.professionalId)?value:null;
    } catch{return null;}
}
export function domainRequestView(record) {
    const value=record&&decode(record);
    return value?{
        desiredDomain:value.desiredDomain, requestedAt:record.created_at, resolvedAt:record.read_at,
        emailStatus:['SENT','DELIVERED'].includes(record.email_status)?'SENT':record.email_status==='FAILED'?'FAILED':'PENDING',
    }:null;
}
async function getRow(db,id){
    const {data,error}=await db.from('owner_notifications').select(fields).eq('id',domainRequestId(id)).maybeSingle();
    if(error)throw error;return data;
}
export async function professionalDomainRequest(db,id){return domainRequestView(await getRow(db,id));}
export async function professionalDomainRequests(db,ids){
    if(!ids.length)return {};
    const {data,error}=await db.from('owner_notifications').select(fields).in('id',ids.map(domainRequestId));
    if(error)throw error;
    return Object.fromEntries((data||[]).map(item=>[item.id.slice(prefix.length),domainRequestView(item)]));
}
export async function deliverDeveloperDomainNotice(db,record,sendEmail){
    const value=decode(record);
    if(!value||record.read_at||!['PENDING','FAILED'].includes(record.email_status)||record.email_attempts>=5)return record;
    const link=mainHost?`https://${mainHost}/admin/usuarios#profissional-${value.professionalId}`:'';
    const text=[
        'Um profissional solicitou domínio próprio no AgendaAI Pro.',
        `Profissional: ${value.name}`,
        `Página atual: ${value.slug}.${mainHost}`,
        `Domínio desejado: ${value.desiredDomain||'Ainda não informado'}`,
        link?'Abra o pedido em Equipes e administradores: '+link:'',
    ].filter(Boolean).join('\n');
    let result;
    try{result=await sendEmail(platform.administratorEmail,'Novo pedido de domínio próprio',text,`professional-domain:${value.version}`);}
    catch{result={sent:false,reason:'transport_failed'};}
    const next={email_status:result.sent?'SENT':'FAILED',email_attempts:(record.email_attempts||0)+1,last_attempt_at:new Date().toISOString(),email_provider_id:result.id||null,email_error:result.reason||null};
    const {error}=await db.from('owner_notifications').update(next).eq('id',record.id).eq('body',record.body).eq('email_attempts',record.email_attempts||0).is('read_at',null);
    if(error)throw error;
    return {...record,...next};
}
export async function submitProfessionalDomainRequest(db,pro,desire,sendEmail){
    let previous=await getRow(db,pro.id);
    if(previous&&!previous.read_at)return domainRequestView(previous);
    const body=JSON.stringify({
        professionalId:pro.id,name:pro.name,slug:pro.slug,desiredDomain:desire,version:crypto.randomUUID(),
    });
    const entry={title:'Solicitação de domínio próprio',body,link:'/admin/usuarios',kind:'BOOKING',created_at:new Date().toISOString(),read_at:null,email_status:'PENDING',email_attempts:0,last_attempt_at:null,email_error:null,email_provider_id:null};
    const result=previous
        ? await db.from('owner_notifications').update(entry).eq('id',previous.id).eq('body',previous.body).select(fields).maybeSingle()
        : await db.from('owner_notifications').upsert({id:domainRequestId(pro.id),...entry},{onConflict:'id',ignoreDuplicates:true}).select(fields).maybeSingle();
    if(result.error)throw result.error;
    if(!result.data){previous=await getRow(db,pro.id);return domainRequestView(previous);}
    try{return domainRequestView(await deliverDeveloperDomainNotice(db,result.data,sendEmail));}
    catch{ return domainRequestView(result.data); }
}
export async function retryDeveloperDomainNotices(db,sendEmail){
    const {data,error}=await db.from('owner_notifications').select(fields).like('id',domainRequestPattern).is('read_at',null).in('email_status',['PENDING','FAILED']).lt('email_attempts',5).order('created_at').limit(10);
    if(error)throw error;
    for(const record of data||[])await deliverDeveloperDomainNotice(db,record,sendEmail).catch(()=>{});
}
export async function resolveProfessionalDomainRequest(db,id){
    const result=await db.from('owner_notifications').update({read_at:new Date().toISOString()}).eq('id',domainRequestId(id)).is('read_at',null);
    if(result.error)throw result.error;
}
