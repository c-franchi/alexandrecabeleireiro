import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useEffect, useState } from 'react';
import { ImagePlus, Pencil, ShoppingBag } from 'lucide-react';
import { parseMoneyCents } from '@/imported/lib/inventory-operations';
import { useConfirmAction } from '@/imported/app/confirm-action';
const money = (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const productPhotos = product => product?.image_urls?.length ? product.image_urls : product?.image_url ? [product.image_url] : [];
const displayDate = (date) => date.split('-').reverse().join('/');
export default function StorePanel() {
    const { confirm, dialog } = useConfirmAction();
    const [products, setProducts] = useState([]), [orders, setOrders] = useState([]), [name, setName] = useState(''), [description, setDescription] = useState(''), [price, setPrice] = useState(''), [stock, setStock] = useState('0'), [stockAtEdit, setStockAtEdit] = useState(0), [minimumStock, setMinimumStock] = useState('0'), [unitCost, setUnitCost] = useState('0,00'), [allowPreorder, setAllowPreorder] = useState(false), [active, setActive] = useState(true), [images, setImages] = useState([]), [editing, setEditing] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    async function load() { const response = await fetch('/api/admin/store', { cache: 'no-store' }); const data = await response.json(); if (response.ok) {
        setProducts(data.products);
        setOrders(data.orders);
    }
    else
        setMessage(data.error || 'Não foi possível carregar a loja.'); }
    useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, []);
    function beginEdit(product) { setEditing(product.id); setName(product.name); setDescription(product.description || ''); setPrice((product.price_cents / 100).toFixed(2).replace('.', ',')); setStock(String(product.stock)); setStockAtEdit(product.stock); setMinimumStock(String(product.minimum_stock || 0)); setUnitCost(((product.unit_cost_cents || 0) / 100).toFixed(2).replace('.', ',')); setAllowPreorder(Boolean(product.allow_preorder)); setActive(Boolean(product.active)); setImages([]); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    function reset() { setEditing(''); setName(''); setDescription(''); setPrice(''); setStock('0'); setStockAtEdit(0); setMinimumStock('0'); setUnitCost('0,00'); setAllowPreorder(false); setActive(true); setImages([]); const input = document.querySelector('#product-photos'); if (input)
        input.value = ''; }
    const editingPhotos = productPhotos(products.find(product => product.id === editing));
    function choosePhotos(event) {
        const files = Array.from(event.target.files || []);
        const unsupported = files.find(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !file.size);
        const tooLarge = files.find(file => file.size > 8 * 1024 * 1024);
        const problem = files.length > 8 ? 'Selecione no máximo 8 fotos por envio.'
            : unsupported ? `A foto "${unsupported.name}" não é compatível. Use JPG, PNG ou WebP.`
            : tooLarge ? `A foto "${tooLarge.name}" ultrapassa 8 MB. Reduza o tamanho e tente novamente.` : '';
        setMessage(problem);
        if (problem) event.target.value = '';
        setImages(problem ? [] : files);
    }
    async function save(event) { event.preventDefault(); if (busy)
        return; const cents = parseMoneyCents(price); if (cents === null || cents < 1) {
        setMessage('Informe um preço válido maior que zero.');
        return;
    } const costCents = parseMoneyCents(unitCost); if (costCents === null) {
        setMessage('Confira o custo unitário.');
        return;
    } const form = new FormData(); form.set('minimum_stock', minimumStock); form.set('unit_cost_cents', String(costCents)); if (editing)
        form.set('expected_stock', String(stockAtEdit)); form.set('name', name); form.set('description', description); form.set('price_cents', String(cents)); form.set('stock', stock); form.set('allow_preorder', String(allowPreorder)); form.set('active', String(active)); for (const file of images)
        form.append('images', file); if (editing)
        form.set('id', editing); setBusy(true); try {
        const response = await fetch('/api/admin/store', { method: editing ? 'PATCH' : 'POST', body: form });
        const data = await response.json();
        if (!response.ok)
            throw Error(data.error || 'Não foi possível salvar o produto.');
        const photoStatus = images.length ? ` ${images.length} foto(s) salva(s).` : !editingPhotos.length ? ' Nenhuma foto cadastrada.' : '';
        setMessage((editing ? 'Produto atualizado.' : 'Produto cadastrado.') + photoStatus);
        reset();
        await load();
    }
    catch (error) {
        setMessage(error instanceof Error ? error.message : 'Falha ao salvar.');
    }
    finally {
        setBusy(false);
    } }
    async function updateOrder(order, changes) { if (changes.status === 'CANCELLED' && !await confirm({ title: 'Cancelar encomenda?', description: 'O pedido será cancelado e os itens que estavam reservados voltarão ao estoque. Avise o cliente sobre o cancelamento.', confirmLabel: 'Cancelar encomenda', danger: true }))
        return; const response = await fetch('/api/admin/store/orders', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: order.id, ...changes }) }); const data = await response.json(); setMessage(response.ok ? 'Encomenda atualizada.' : data.error || 'Não foi possível atualizar.'); if (response.ok)
        await load(); }
    async function toggle(product) { const form = new FormData(); form.set('id', product.id); form.set('visibility_only', 'true'); form.set('active', String(!product.active)); const response = await fetch('/api/admin/store', { method: 'PATCH', body: form }); const data = await response.json(); setMessage(response.ok ? 'Disponibilidade atualizada.' : data.error || 'Não foi possível atualizar.'); if (response.ok)
        await load(); }
    const statusLabel = (status) => ({ PENDING: 'Aguardando confirmação', CONFIRMED: 'Confirmada', READY: 'Separada', DELIVERED: 'Entregue', CANCELLED: 'Cancelada' }[status] || status);
    return <div className="store-admin-layout">{dialog}
    <section className="form-panel full"><p className="eyebrow">CATÁLOGO</p><h2>{editing ? 'Editar produto' : 'Adicionar produto'}</h2><p className="muted">Cadastre itens para venda avulsa. Todos os pedidos são retirados presencialmente no estabelecimento. Produtos sem estoque podem aceitar encomendas.</p><form className="stack" onSubmit={save}><label>Nome do produto<input required maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Pomada modeladora"/></label><label>Descrição<textarea maxLength={800} rows={3} value={description} onChange={event => setDescription(event.target.value)} placeholder="Detalhes, tamanho ou forma de uso"/></label><div className="admin-form-two"><label>Preço (R$)<input required inputMode="decimal" value={price} onChange={event => setPrice(event.target.value)} placeholder="Ex.: 39,90"/></label><label>Estoque atual<input required type="number" min="0" max="100000" step="1" value={stock} onChange={event => setStock(event.target.value)}/></label></div><div className="admin-form-two"><label>Estoque mínimo<input required type="number" min="0" max="100000" step="1" value={minimumStock} onChange={event => setMinimumStock(event.target.value)}/></label><label>Custo unitário de referência (R$)<input required inputMode="decimal" value={unitCost} onChange={event => setUnitCost(event.target.value)}/></label></div><p className="muted">O custo de referência não é despesa de caixa. Para compras, perdas e conferência, use a seção Estoque. Alterar só os dados do produto preserva reservas feitas durante a edição.</p><label className="admin-checkbox"><input type="checkbox" checked={allowPreorder} onChange={event => setAllowPreorder(event.target.checked)}/>Aceitar encomenda quando o estoque chegar a zero</label>{editing && <label className="admin-checkbox"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)}/>Produto visível na loja</label>}{editing && (editingPhotos.length ? <div className="product-photo-preview"><span>Fotos cadastradas</span><div>{editingPhotos.map((url, index) => <img key={index} src={url} alt={`Foto ${index + 1} atual`}/>)}</div></div> : <p className="muted">Este produto ainda não tem uma foto disponível no catálogo.</p>)}<label className="store-image-input"><ImagePlus size={19}/>Fotos do produto (opcional, até 8 fotos JPG, PNG ou WebP por envio, máximo 8 MB cada)<input id="product-photos" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={choosePhotos}/></label>{images.length > 0 && <p className="muted">{images.length} foto(s) selecionada(s). Ao salvar, elas serão adicionadas às fotos cadastradas.</p>}<div className="admin-row-actions"><Button className="button" type="submit" disabled={busy}>{busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Adicionar produto'}</Button>{editing && <Button type="button" onClick={reset}>Cancelar edição</Button>}</div></form>{message && <p role="status" className="admin-message">{message}</p>}</section>
    <section className="form-panel full"><h2>Produtos cadastrados</h2>{products.length ? <ul className="admin-list store-product-list">{products.map(product => <li key={product.id}><div className="store-admin-product">{productPhotos(product).length ? <img src={productPhotos(product)[0]} alt=""/> : <span className="store-product-placeholder"><ShoppingBag size={22}/></span>}<div><strong>{product.name}</strong><p className="muted">{money(product.price_cents)} · Estoque: {product.stock} · Mínimo: {product.minimum_stock || 0}{product.allow_preorder ? ' · Aceita encomendas' : ''} · {product.active ? 'Visível' : 'Oculto'} · {productPhotos(product).length ? `${productPhotos(product).length} foto(s)` : 'Sem foto disponível'}</p></div></div><div className="admin-row-actions"><Button type="button" onClick={() => beginEdit(product)}><Pencil size={15}/> Editar</Button><Button type="button" onClick={() => void toggle(product)}>{product.active ? 'Ocultar' : 'Publicar'}</Button></div></li>)}</ul> : <p className="muted">Nenhum produto cadastrado.</p>}</section>
    <section className="form-panel full"><p className="eyebrow">VENDAS E PEDIDOS</p><h2>Pedidos da loja</h2><p className="muted">Vendas avulsas, com retirada presencial no estabelecimento. Revise comprovantes Pix recebidos pelo WhatsApp e confirme o pagamento aqui.</p>{orders.length ? <div className="store-order-list">{orders.map(order => <article className="store-order-card" key={order.id}><header><div><strong>{order.customer_name}</strong><small>{order.email} · {order.customer_phone || 'Telefone não informado'} · Pedido {order.id.slice(0, 8)}</small></div><strong>{money(order.total_cents)}</strong></header><p className="muted">{order.date && order.time ? `Agendamento associado: ${displayDate(order.date)} às ${order.time} · ${order.service_name}` : 'Retirada presencial no estabelecimento'}</p><ul>{order.items.map((item, index) => <li key={`${order.id}-${index}`}>{item.quantity}× {item.product_name}{item.is_preorder ? ' · ENCOMENDA' : ''} — {money(item.unit_price_cents * item.quantity)}</li>)}</ul><p><strong>{statusLabel(order.status)}</strong> · {order.payment_status === 'PAID' ? 'Pago' : order.payment_method === 'PIX' ? 'Aguardando confirmação do Pix' : 'Pagar na retirada'}</p><div className="admin-row-actions">{order.status === 'PENDING' && <Button type="button" onClick={() => void updateOrder(order, { status: 'CONFIRMED' })}>Confirmar pedido</Button>}{['PENDING', 'CONFIRMED'].includes(order.status) && <Button type="button" onClick={() => void updateOrder(order, { status: 'READY' })}>Marcar separado</Button>}{order.status === 'READY' && <Button type="button" onClick={() => void updateOrder(order, { status: 'DELIVERED', payment_status: 'PAID' })}>Entregue e pago</Button>}{order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && order.payment_status !== 'PAID' && <Button type="button" onClick={() => void updateOrder(order, { payment_status: 'PAID' })}>{order.payment_method === 'PIX' ? 'Confirmar Pix recebido' : 'Marcar pago'}</Button>}{!['CANCELLED', 'DELIVERED'].includes(order.status) && order.payment_status !== 'PAID' && <Button type="button" onClick={() => void updateOrder(order, { status: 'CANCELLED' })}>Cancelar pedido</Button>}</div></article>)}</div> : <p className="muted">Ainda não há vendas ou pedidos.</p>}</section>
  </div>;
}
