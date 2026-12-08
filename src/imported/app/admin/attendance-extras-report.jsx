import {useEffect,useState} from 'react';
import {apiFetch} from '@/imported/api-client';
import {attendanceQuantityLabel} from '@/imported/lib/attendance-extras';

const money=cents=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={product:'Produto',supply:'Insumo extra',service:'Serviço avulso',legacy:'Registro anterior, sem baixa'};
export default function AttendanceExtrasReport({month}){
    const [result,setResult]=useState(null),[error,setError]=useState('');
    useEffect(()=>{
        let active=true;
        setResult(null);setError('');
        if(!month)return;
        void apiFetch(`/api/admin/finance/extras?month=${encodeURIComponent(month)}`,{cache:'no-store'}).then(async response=>{
            const data=await response.json();
            if(!response.ok)throw Error(data.error||'Não foi possível consultar os extras do mês.');
            if(active)setResult(data);
        }).catch(error=>{if(active)setError(error.message);});
        return ()=>{active=false;};
    },[month]);
    if(error)return <p role="alert">{error}</p>;
    if(!result)return <p role="status">{month?'Carregando extras do mês…':'Selecione um mês.'}</p>;
    if(!result.visits.length)return <p>Nenhum extra ou consumo adicional registrado nos atendimentos deste mês.</p>;
    return <div className="attendance-monthly stack">
        <p className="muted">Resumo pela data do atendimento. Os valores abaixo fazem parte do total do atendimento e não são somados novamente ao fluxo de caixa.</p>
        <div className="finance-summary">
          <div><span>Extras lançados</span><strong>{money(result.revenue)}</strong></div>
          <div><span>Extras de atendimentos pagos</span><strong>{money(result.paid)}</strong></div>
          <div><span>Produtos cobrados</span><strong>{money(result.products)}</strong></div>
          <div><span>Serviços avulsos</span><strong>{money(result.services)}</strong></div>
          <div><span>Custo dos itens consumidos</span><strong>{money(result.cost)}</strong></div>
        </div>
        {result.consumption.length>0&&<section><h3>Consumo por produto ou insumo</h3><ul className="admin-list">{result.consumption.map(item=><li key={item.kind+':'+item.label}><div><strong>{item.label}</strong><p>{attendanceQuantityLabel(item)} · Custo {money(item.cost_cents)}</p></div></li>)}</ul></section>}
        <section><h3>Extras por atendimento</h3><div className="booking-list">{result.visits.map(visit=><article className="attendance-extra-row" key={visit.id}>
          <strong>{visit.name}</strong><p>{visit.date.split('-').reverse().join('/')} às {visit.time} · {visit.service_name}</p>
          <p>{visit.cancelled?'Cancelado':visit.paid?'Pago':'Em aberto'} · Extras: {money(visit.extra)}</p>
          <ul>{visit.items.map((item,index)=><li key={index}>{labels[item.kind]}: <strong>{item.label}</strong>{['product','supply'].includes(item.kind)&&` · ${attendanceQuantityLabel(item)}`}{item.cents>0&&` · ${money(item.cents)}`}</li>)}</ul>
        </article>)}</div></section>
    </div>;
}
