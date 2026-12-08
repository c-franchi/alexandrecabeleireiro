export function parseMaterialQuantity(value) {
    const text=String(value??'').trim().replace(',','.');
    if(!/^\d+(?:\.\d{1,3})?$/.test(text))return null;
    const [whole,dec='']=text.split('.');
    const milli=Number(whole)*1000+Number(dec.padEnd(3,'0'));
    return Number.isSafeInteger(milli)&&milli>0&&milli<=99999999?milli:null;
}
export const attendanceQuantity=(item,value=item.quantity)=>item.kind==='supply'?value/1000:value;
export const attendanceQuantityLabel=item=>`${attendanceQuantity(item).toLocaleString('pt-BR',{maximumFractionDigits:3})} ${item.unit||'un'}`.trim();
export function attendanceExtraReport(bookings){
    const visits=[], stock=new Map();
    let revenue=0,services=0,products=0,cost=0,paid=0;
    for(const booking of bookings){
        const saved=booking.attendance_pricing;
        const stored=Array.isArray(saved?.items)?saved.items:[];
        const items=stored.length?stored:saved?.extra_cents>0?[{kind:'legacy',label:saved.extra_note||'Extra anterior sem baixa',quantity:1,cents:saved.extra_cents,cost_cents:0}]:[];
        if(!items.length)continue;
        const cancelled=booking.status==='CANCELLED';
        const extra=items.reduce((sum,item)=>sum+item.cents,0);
        visits.push({id:booking.id,date:booking.date,time:booking.time,name:booking.name,service_name:booking.services?.name||'Atendimento',paid:booking.payment_status==='PAID',cancelled,extra,items});
        if(cancelled)continue;
        revenue+=extra;
        if(booking.payment_status==='PAID')paid+=extra;
        for(const item of items){
            cost+=item.cost_cents||0;
            if(item.kind==='service')services+=item.cents;
            if(item.kind==='product')products+=item.cents;
            if(['product','supply'].includes(item.kind)){
                const key=item.kind+':'+item.id;
                const previous=stock.get(key)||{kind:item.kind,label:item.label,unit:item.unit,quantity:0,cost_cents:0};
                stock.set(key,{...previous,quantity:previous.quantity+item.quantity,cost_cents:previous.cost_cents+(item.cost_cents||0)});
            }
        }
    }
    return {visits,consumption:[...stock.values()].sort((a,b)=>a.label.localeCompare(b.label,'pt-BR')),revenue,services,products,cost,paid};
}
