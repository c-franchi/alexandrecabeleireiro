import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
import Link from '@/imported/link';
import { parseMoneyCents } from '@/imported/lib/inventory-operations';
const money = (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const labels = { PURCHASE: 'Compra / entrada', LOSS: 'Perda', COUNT: 'Conferência de saldo', INITIAL: 'Saldo inicial', SYSTEM: 'Movimentação do sistema' };
export default function InventoryPanel() {
    const [products, setProducts] = useState([]), [movements, setMovements] = useState([]), [productId, setProductId] = useState(''), [kind, setKind] = useState('PURCHASE'), [quantity, setQuantity] = useState('1'), [cost, setCost] = useState('0,00'), [note, setNote] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true), [requestKey, setRequestKey] = useState('');
    async function load() { try {
        const response = await fetch('/api/admin/inventory', { cache: 'no-store' }), data = await response.json();
        if (!response.ok)
            throw Error(data.error || 'Não foi possível carregar o estoque.');
        setProducts(data.products || []);
        setMovements(data.movements || []);
    }
    catch (error) {
        setMessage(error instanceof Error ? error.message : 'Falha ao carregar estoque.');
    }
    finally {
        setLoading(false);
    } }
    useEffect(() => { const timer = setTimeout(() => { setRequestKey(crypto.randomUUID()); void load(); }, 0); return () => clearTimeout(timer); }, []);
    const selected = products.find(product => product.id === productId), low = products.filter(product => product.active && product.stock <= product.minimum_stock);
    async function submit(event) { event.preventDefault(); if (busy)
        return; const qty = Number(quantity), cents = parseMoneyCents(cost); if (!Number.isSafeInteger(qty) || qty < (kind === 'COUNT' ? 0 : 1) || qty > 100000 || cents === null || note.trim().length < 3) {
        setMessage('Confira quantidade inteira, custo e justificativa.');
        return;
    } setBusy(true); setMessage(''); try {
        const response = await fetch('/api/admin/inventory', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request_key: requestKey, product_id: productId, kind, quantity: qty, unit_cost_cents: cents, note: note.trim() }) }), data = await response.json();
        if (!response.ok)
            throw Error(data.error || 'Não foi possível registrar.');
        setMessage(data.replayed ? 'Esta movimentação já estava registrada; o saldo não foi repetido.' : 'Movimentação registrada.');
        setRequestKey(crypto.randomUUID());
        setNote('');
        setQuantity('1');
        await load();
    }
    catch (error) {
        setMessage(error instanceof Error ? error.message : 'Falha ao registrar.');
    }
    finally {
        setBusy(false);
    } }
    return <div className="store-admin-layout">
  <section className="form-panel full"><p className="eyebrow">CONTROLE DE PRODUTOS</p><h2>Estoque e movimentações</h2><p className="muted">Acompanhe a disponibilidade da loja. Reservas de pedidos reduzem o saldo disponível; cancelamentos devolvem os itens. Custos são referências de compra, não lançamentos de caixa.</p><p><Link href="/admin/loja">Cadastrar produtos, custos e estoque mínimo na loja →</Link></p>{loading ? <p role="status">Carregando estoque…</p> : <><h3>Estoque mínimo</h3>{low.length ? <ul className="admin-list">{low.map(product => <li key={product.id}><div><strong>{product.name}</strong><p className="muted">Disponível: {product.stock} · Mínimo: {product.minimum_stock} · {product.unit_cost_cents ? `Custo de referência: ${money(product.unit_cost_cents)}` : 'Custo não informado'}</p></div></li>)}</ul> : <p className="muted">Nenhum produto ativo no estoque mínimo.</p>}</>}
  </section>
  <section className="form-panel full"><h2>Registrar movimentação</h2><p className="muted">Use entrada para compras e perda para avarias. Na conferência, informe o saldo disponível correto, descontando itens já reservados. O histórico é preservado.</p><form className="stack" onSubmit={submit}>
   <label>Produto<select required value={productId} onChange={event => { setProductId(event.target.value); const product = products.find(item => item.id === event.target.value); setCost(((product?.unit_cost_cents || 0) / 100).toFixed(2).replace('.', ',')); }}><option value="">Selecione</option>{products.map(product => <option value={product.id} key={product.id}>{product.name} · {product.stock} disponível(is){!product.active ? ' · oculto' : ''}</option>)}</select></label>
   <div className="admin-form-two"><label>Operação<select value={kind} onChange={event => setKind(event.target.value)}><option value="PURCHASE">Compra / entrada</option><option value="LOSS">Perda</option><option value="COUNT">Conferir saldo disponível</option></select></label><label>{kind === 'COUNT' ? 'Saldo disponível contado' : 'Quantidade'}<input required type="number" min={kind === 'COUNT' ? 0 : 1} max="100000" step="1" value={quantity} onChange={event => setQuantity(event.target.value)}/></label></div>
   {kind === 'PURCHASE' && <label>Custo unitário da compra (R$)<input required inputMode="decimal" value={cost} onChange={event => setCost(event.target.value)} placeholder="Ex.: 12,50"/></label>}
   <label>Justificativa<input required minLength={3} maxLength={300} value={note} onChange={event => setNote(event.target.value)} placeholder="Ex.: compra de 5 unidades ou frasco avariado"/></label>
   {selected && <p className="muted">Saldo disponível atual: {selected.stock}. O saldo não pode ficar negativo.</p>}<Button className="button" disabled={busy || !productId || !requestKey} type="submit">{busy ? 'Registrando…' : 'Registrar movimentação'}</Button>
  </form>{message && <p className="admin-message" role="status">{message}</p>}</section>
  <section className="form-panel full"><h2>Últimas 100 movimentações</h2><p className="muted">O histórico começa nesta atualização. Operações anteriores não são reconstruídas. “Sistema” inclui alterações do catálogo e reservas/devoluções de pedidos.</p>{movements.length ? <ul className="admin-list">{movements.map(movement => <li key={movement.id}><div><strong>{movement.product_name} · {movement.quantity_delta > 0 ? '+' : ''}{movement.quantity_delta}</strong><p>{labels[movement.kind] || movement.kind} · {movement.stock_before} → {movement.stock_after}</p><p className="muted">{movement.note} · {new Date(movement.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</p></div></li>)}</ul> : <p className="muted">Nenhuma movimentação registrada desde a atualização.</p>}</section>
 </div>;
}
