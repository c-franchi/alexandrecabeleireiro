import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
import { plans, moduleLabels } from '@/imported/lib/plans';
export default function LicensePanel() {
    const [data, setData] = useState(null), [plan, setPlan] = useState('agenda'), [note, setNote] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => { fetch('/api/admin/license', { cache: 'no-store' }).then(r => r.json()).then(v => { if (v.error)
        throw Error(v.error); setData(v); setPlan(v.plan); }).catch(() => setMessage('Não foi possível consultar o plano. Atualize a página.')); }, []);
    async function save(e) { e.preventDefault(); setBusy(true); try {
        const r = await fetch('/api/admin/license', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ plan, note }) });
        const v = await r.json();
        if (!r.ok)
            throw Error(v.error);
        window.location.reload();
    }
    catch (e) {
        setMessage(e instanceof Error ? e.message : 'Falha ao salvar.');
        setBusy(false);
    } }
    return <section className="form-panel full"><h2>Meu plano e ferramentas</h2>{data && <><p>Plano atual: <strong>{plans[data.plan].name}</strong></p><ul>{plans[data.plan].modules.map(m => <li key={m}>{moduleLabels[m]}</li>)}</ul><p>Todos os planos incluem apresentação personalizada e edição das informações do negócio.</p><p>A mensalidade remunera o acesso às ferramentas, hospedagem, manutenção e suporte contratado.</p>{data.plan === 'premium' && <p><strong>Premium:</strong> a preparação de imagens e conteúdo é um serviço inicial, no escopo combinado. Não inclui criação mensal de conteúdo nem alterações ilimitadas.</p>}<p>Estoque disponível: produtos, entradas, perdas e ajuste de saldo. Consumo de insumos por serviço ainda não está incluído nesta versão.</p>{data.canManage ? <form className="stack" onSubmit={save}><h3>Liberação administrativa</h3><p>Ative o plano após confirmar a contratação e o pagamento. Esta ação não efetua cobranças.</p><label>Plano<select value={plan} onChange={e => setPlan(e.target.value)}>{Object.entries(plans).map(([id, p]) => <option key={id} value={id}>{p.name}</option>)}</select></label><label>Justificativa<input required minLength={3} maxLength={300} value={note} onChange={e => setNote(e.target.value)} placeholder="Ex.: contratação confirmada"/></label><p>Trocar o plano altera o acesso aos módulos e preserva os dados existentes.</p><Button className="button" disabled={busy}>{busy ? 'Salvando…' : 'Aplicar plano'}</Button></form> : <p>Para alterar o plano, fale com a administração AgendaAÍ.</p>}</>}{message && <p role="status">{message}</p>}</section>;
}
