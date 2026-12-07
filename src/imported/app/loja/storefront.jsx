import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { useSite } from '@/imported/app/site-context';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, ArrowRight, Copy, MapPin, ShoppingBag } from 'lucide-react';
import Link from '@/imported/link';
const money = (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export default function Storefront({ products, signedIn, initialName = '', initialEmail = '' }) {
    const { brand, demoTheme } = useSite();
    const [catalog, setCatalog] = useState(products), [cart, setCart] = useState({}), [orders, setOrders] = useState([]), [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [photoIndex, setPhotoIndex] = useState({});
    const [name, setName] = useState(initialName), [email, setEmail] = useState(initialEmail), [phone, setPhone] = useState(''), [paymentMethod, setPaymentMethod] = useState(''), [pix, setPix] = useState(null), [qr, setQr] = useState(''), [acceptedLegal, setAcceptedLegal] = useState(false);
    const requestId = useRef(null), sending = useRef(false);
    const cartItems = useMemo(() => catalog.filter(product => cart[product.id] > 0), [cart, catalog]);
    const total = cartItems.reduce((sum, product) => sum + product.price_cents * cart[product.id], 0);
    const loadOrders = useCallback(async () => { if (!signedIn || demoTheme)
        return; try {
        const response = await fetch('/api/cliente/orders', { cache: 'no-store' });
        const data = await response.json();
        if (response.ok && Array.isArray(data))
            setOrders(data);
    }
    catch { } }, [signedIn, demoTheme]);
    useEffect(() => { const timer = window.setTimeout(() => void loadOrders(), 0); return () => clearTimeout(timer); }, [loadOrders]);
    useEffect(() => { if (!pix?.pix_code)
        return; let active = true; void QRCode.toDataURL(pix.pix_code, { width: 240, margin: 2, color: { dark: '#21180d', light: '#ffffff' } }).then(value => { if (active)
        setQr(value); }).catch(() => { if (active)
        setQr(''); }); return () => { active = false; }; }, [pix]);
    function add(product) { setCart(current => ({ ...current, [product.id]: Math.min((current[product.id] || 0) + 1, product.stock > 0 ? product.stock : 20) })); requestId.current = null; setPix(null); setQr(''); setMessage(`${product.name} adicionado à sacola.`); }
    function movePhoto(product, direction) { const count = product.image_urls?.length || 0; if (count < 2)
        return; setPhotoIndex(current => ({ ...current, [product.id]: ((current[product.id] || 0) + direction + count) % count })); }
    function changeQuantity(id, quantity) { setCart(current => ({ ...current, [id]: quantity > 0 ? quantity : 0 })); requestId.current = null; setPix(null); setQr(''); }
    async function placeOrder(event) {
        event.preventDefault();
        if (sending.current)
            return;
        if (!cartItems.length) {
            setMessage('Adicione pelo menos um produto à sacola.');
            return;
        }
        if (!paymentMethod) {
            setMessage('Escolha a forma de pagamento.');
            return;
        }
        if (demoTheme) {
            setCart({});
            setMessage('Demonstração: pedido fictício, nada foi registrado.');
            return;
        }
        sending.current = true;
        setBusy(true);
        setMessage('Registrando sua compra…');
        const id = requestId.current || crypto.randomUUID();
        requestId.current = id;
        try {
            const response = await fetch('/api/cliente/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ request_id: id, items: cartItems.map(product => ({ product_id: product.id, quantity: cart[product.id] })), payment_method: paymentMethod, customer_name: name, customer_email: email, customer_phone: phone }) });
            const data = await response.json();
            if (!response.ok)
                throw Error(data.error || 'Não foi possível concluir a compra.');
            setCart({});
            requestId.current = null;
            setMessage(paymentMethod === 'PIX' ? `Pedido #${String(data.id).slice(0, 8)} criado. Faça o Pix para confirmar o pagamento.` : `Pedido #${String(data.id).slice(0, 8)} registrado. O pagamento será feito na retirada.`);
            setQr('');
            setPix(paymentMethod === 'PIX' && data.pix_code ? { id: data.id, total_cents: data.total_cents, pix_code: data.pix_code, pix_name: data.pix_name || '' } : null);
            await Promise.all([loadOrders(), fetch('/api/store', { cache: 'no-store' }).then(result => result.json()).then(items => { if (Array.isArray(items))
                    setCatalog(items); }).catch(() => { })]);
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : 'Não foi possível concluir a compra.');
        }
        finally {
            sending.current = false;
            setBusy(false);
        }
    }
    async function copyPix() { if (!pix)
        return; try {
        await navigator.clipboard.writeText(pix.pix_code);
        setMessage('Código Pix copiado.');
    }
    catch {
        setMessage('Não foi possível copiar o código Pix.');
    } }
    const orderStatus = (status) => ({ PENDING: 'Aguardando confirmação', CONFIRMED: 'Confirmado', READY: 'Separado para retirada', DELIVERED: 'Entregue', CANCELLED: 'Cancelado' }[status] || status);
    return <main className="store-page">
    <section className="store-hero wrap"><p className="eyebrow">CUIDADO TAMBÉM EM CASA</p><h1>Produtos</h1><p>Compre mesmo sem agendar um serviço. Todos os pedidos são retirados presencialmente no estabelecimento.</p><p className="store-pickup-banner"><MapPin size={20}/> Retirada no local · Endereço e horário combinados pelo WhatsApp.</p></section>
    <div className="wrap store-layout"><section className="store-catalog"><div className="section-head"><p className="eyebrow">CATÁLOGO</p><h2>Escolha seus produtos</h2></div>{catalog.length ? <div className="store-product-grid">{catalog.map(product => { const urls = product.image_urls?.length ? product.image_urls : product.image_url ? [product.image_url] : []; const selected = (photoIndex[product.id] || 0) % Math.max(urls.length, 1); return <article className="store-product-card" key={product.id}><div className="store-product-media">{urls.length ? <img src={urls[selected]} alt={`${product.name} — foto ${selected + 1}`} loading="lazy"/> : <div className="store-product-image-empty"><span className="store-photo-unavailable"><ShoppingBag size={30} aria-hidden="true"/><span>Foto indisponível</span></span></div>}{urls.length > 1 && <><Button className="product-photo-arrow previous" type="button" aria-label="Foto anterior" onClick={() => movePhoto(product, -1)}><ArrowLeft size={19}/></Button><Button className="product-photo-arrow next" type="button" aria-label="Próxima foto" onClick={() => movePhoto(product, 1)}><ArrowRight size={19}/></Button><div className="product-photo-dots" aria-label={`Foto ${selected + 1} de ${urls.length}`}>{urls.map((_, index) => <Button key={index} type="button" aria-label={`Ver foto ${index + 1}`} aria-current={selected === index} onClick={() => setPhotoIndex(current => ({ ...current, [product.id]: index }))}/>)}</div></>}</div><div className="store-product-copy"><h3>{product.name}</h3>{product.description && <p>{product.description}</p>}<strong>{money(product.price_cents)}</strong><span className={`store-stock ${product.stock === 0 ? 'preorder' : ''}`}>{product.stock > 0 ? `${product.stock} em estoque` : product.allow_preorder ? 'Disponível por encomenda' : 'Esgotado'}</span><Button className="button" type="button" disabled={product.stock === 0 && !product.allow_preorder} onClick={() => add(product)}>Adicionar <ArrowRight size={17}/></Button></div></article>; })}</div> : <div className="empty store-empty">Os produtos estarão disponíveis em breve.</div>}</section>
      <aside className="store-checkout form-panel"><p className="eyebrow">COMPRA DIRETA</p><h2>Sacola</h2>{cartItems.length ? <ul className="store-cart-items">{cartItems.map(product => <li key={product.id}><div><strong>{product.name}</strong><span>{money(product.price_cents)} cada {product.stock === 0 ? '· Encomenda' : ''}</span></div><input aria-label={`Quantidade de ${product.name}`} type="number" min="0" max={product.stock > 0 ? product.stock : 20} value={cart[product.id]} onChange={event => changeQuantity(product.id, Number(event.target.value))}/></li>)}</ul> : <p className="muted">Adicione produtos para montar seu pedido.</p>}<p className="store-total"><span>Total</span><strong>{money(total)}</strong></p>
        <form className="stack" onSubmit={placeOrder}><label>Nome<input required minLength={2} maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="Seu nome"/></label><label>E-mail<input required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="voce@email.com"/></label><label>WhatsApp / telefone<input required type="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="(16) 99999-9999"/></label><fieldset className="store-payment-options"><legend>Forma de pagamento</legend><label><input type="radio" name="store-payment" required disabled={busy} checked={paymentMethod === 'PIX'} onChange={() => setPaymentMethod('PIX')}/> Pix agora</label><label><input type="radio" name="store-payment" required disabled={busy} checked={paymentMethod === 'PICKUP'} onChange={() => setPaymentMethod('PICKUP')}/> Pagar na retirada</label></fieldset><p className="store-payment-note"><MapPin size={17}/> Retirada presencial no estabelecimento para todos os pedidos. Produto sem estoque será encomendado após a confirmação.</p><label className="store-legal"><input type="checkbox" required checked={acceptedLegal} onChange={event => setAcceptedLegal(event.target.checked)}/><span>Li e aceito os <Link href="/termos-de-servico" target="_blank">Termos de Serviço</Link> e a <Link href="/politica-de-privacidade" target="_blank">Política de Privacidade</Link>.</span></label><Button className="button" type="submit" disabled={busy || !cartItems.length || !acceptedLegal || !paymentMethod}>{busy ? 'Processando…' : paymentMethod === 'PIX' ? 'Comprar e gerar Pix' : 'Fazer pedido'}</Button></form>
        {message && <p role="status" className="store-status">{message}</p>}{paymentMethod === 'PIX' && pix && <section className="store-pix" aria-label="Pagamento Pix"><h3>Finalize o pagamento via Pix</h3><p>Pedido <strong>#{pix.id.slice(0, 8)}</strong> · {money(pix.total_cents)}</p>{pix.pix_name && <p>Recebedor: {pix.pix_name}</p>}{qr && <img src={qr} alt="QR Code Pix para pagamento" width="240" height="240"/>}<label>Código Pix para copiar<textarea readOnly value={pix.pix_code}/></label><Button className="button secondary" type="button" onClick={() => void copyPix()}><Copy size={17}/> Copiar código Pix</Button><a href={`https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(`Olá! Fiz o pedido #${pix.id.slice(0, 8)} na loja e vou enviar o comprovante Pix.`)}`} target="_blank" rel="noreferrer">Enviar comprovante pelo WhatsApp</a></section>}</aside>
    </div>
    {signedIn && <section className="wrap store-orders"><div className="section-head"><p className="eyebrow">ÁREA DO CLIENTE</p><h2>Meus pedidos</h2></div>{orders.length ? <div className="store-order-list">{orders.map(order => <article className="store-order-card" key={order.id}><header><strong>{orderStatus(order.status)}</strong><strong>{money(order.total_cents)}</strong></header>{order.date ? <p className="muted">Agendamento associado: {order.date.split('-').reverse().join('/')} às {order.time} · {order.service_name}</p> : <p className="muted">Retirada presencial no estabelecimento · Pedido #{order.id.slice(0, 8)}</p>}<ul>{order.items.map((item, index) => <li key={`${order.id}-${index}`}>{item.quantity}× {item.product_name}{item.is_preorder ? ' · Encomenda' : ''} — {money(item.unit_price_cents * item.quantity)}</li>)}</ul><small>{order.payment_status === 'PAID' ? 'Pago' : order.payment_method === 'PIX' ? 'Pix aguardando confirmação' : 'Pagamento na retirada'}</small></article>)}</div> : <p className="muted">Seus pedidos aparecerão aqui quando você estiver conectado.</p>}</section>}
  </main>;
}
