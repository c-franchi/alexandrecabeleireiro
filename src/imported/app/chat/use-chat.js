import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/imported/api-client';

const sendUnconfirmed = 'Não consegui confirmar o envio. Seu texto foi preservado; tente enviar novamente.';
function timedSignal(ms) { return typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined; }
function transportFailure(error) {
    return ['AbortError', 'TimeoutError', 'TypeError', 'SyntaxError'].includes(error?.name)
        || /failed to fetch|networkerror|network request failed|load failed|failed to load|aborterror|timeouterror/i.test(error?.message || '');
}
function confirmedMessage(items, id, sender, body) {
    return items.find(item => item.id === id && item.sender === sender && item.body === body);
}

export function useChat({ path, sub = '', sender }) {
    const [messages, setMessages] = useState([]), [body, setBody] = useState('');
    const [status, setStatus] = useState(''), [busy, setBusy] = useState(false);
    const requestVersion = useRef(0), pending = useRef(null), sending = useRef(false);
    const endRef = useRef(null), scrollOnUpdate = useRef(false), lastMessage = useRef(null);
    const readPath = sub ? `${path}?sub=${encodeURIComponent(sub)}` : path;

    useEffect(() => {
        let active = true;
        async function load() {
            const version = ++requestVersion.current;
            try {
                const response = await apiFetch(readPath, { cache: 'no-store' });
                const data = await response.json();
                if (!active || version !== requestVersion.current || sending.current || !Array.isArray(data)) return;
                const uncertain = pending.current;
                if (uncertain && confirmedMessage(data, uncertain.id, sender, uncertain.body)) {
                    pending.current = null;
                    setBody(current => current === uncertain.body ? '' : current);
                    setStatus('Mensagem enviada.');
                }
                const newest = data.at(-1)?.id;
                if (newest && newest !== lastMessage.current && (!lastMessage.current || window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 300)) scrollOnUpdate.current = true;
                lastMessage.current = newest;
                setMessages(data);
            } catch { /* Keep the last good inbox during a temporary connection loss. */ }
        }
        void load();
        const timer = window.setInterval(() => void load(), 20000);
        return () => { active = false; clearInterval(timer); };
    }, [readPath, sender]);

    useEffect(() => {
        if (!scrollOnUpdate.current) return;
        scrollOnUpdate.current = false;
        endRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }, [messages]);

    function edit(text) { setBody(text); if (text.trim() !== pending.current?.body) pending.current = null; }

    function acknowledge(sent) {
        lastMessage.current = sent.id;
        setMessages(current => current.map(item => item.id === sent.id ? sent : item));
        pending.current = null;
        setStatus('Mensagem enviada.');
    }

    async function send(event) {
        event.preventDefault();
        const text = body.trim();
        if (!text || sending.current) return;
        sending.current = true;
        ++requestVersion.current;
        setBusy(true); setStatus('Enviando…'); setBody('');
        const id = pending.current?.id || crypto.randomUUID();
        pending.current = { id, body: text };
        scrollOnUpdate.current = true;
        setMessages(current => [...current.filter(item => item.id !== id), { id, sender, body: text, created_at: new Date().toISOString(), pending: true }]);
        try {
            const response = await apiFetch(path, {
                method: 'POST', headers: { 'content-type': 'application/json' }, signal: timedSignal(10000),
                body: JSON.stringify({ ...(sub ? { sub } : {}), body: text, message_id: id }),
            });
            const result = await response.json();
            if (response.ok && result.message?.id === id) { acknowledge(result.message); return; }
            if (response.status >= 500 || response.ok) throw new TypeError(result.error || 'Envio não confirmado');
            throw Error(result.error || 'Não foi possível enviar a mensagem.');
        } catch (error) {
            if (transportFailure(error)) {
                setStatus('Conferindo se a mensagem foi salva…');
                try {
                    const check = await apiFetch(readPath, { cache: 'no-store', signal: timedSignal(4000) });
                    const data = check.ok ? await check.json() : null;
                    const saved = Array.isArray(data) && confirmedMessage(data, id, sender, text);
                    if (saved) { acknowledge(saved); return; }
                } catch { /* The same ID will be reused if the person retries. */ }
            }
            setMessages(current => current.filter(item => item.id !== id));
            setBody(text);
            setStatus(transportFailure(error) ? sendUnconfirmed : error instanceof Error ? error.message : 'Não foi possível enviar a mensagem.');
        } finally {
            ++requestVersion.current;
            sending.current = false;
            setBusy(false);
        }
    }
    const appendReceipt = useCallback((message, scroll = true) => {
        if (!message?.id) return;
        ++requestVersion.current;
        lastMessage.current = message.id;
        scrollOnUpdate.current = scroll;
        setMessages(current => current.some(item => item.id === message.id) ? current.map(item => item.id === message.id ? message : item) : [...current, message]);
    }, []);
    return { messages, body, edit, status, busy, send, endRef, appendReceipt };
}
