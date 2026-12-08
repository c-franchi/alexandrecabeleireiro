import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '@/imported/api-client';

export function useChat({ path, sub = '', sender }) {
    const [messages, setMessages] = useState([]), [body, setBody] = useState('');
    const [status, setStatus] = useState(''), [busy, setBusy] = useState(false);
    const requestVersion = useRef(0), pendingId = useRef(null), sending = useRef(false);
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
                const newest = data.at(-1)?.id;
                if (newest && newest !== lastMessage.current && (!lastMessage.current || window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 300)) scrollOnUpdate.current = true;
                lastMessage.current = newest;
                setMessages(data);
            } catch { /* Keep the last good inbox during a temporary connection loss. */ }
        }
        void load();
        const timer = window.setInterval(() => void load(), 20000);
        return () => { active = false; clearInterval(timer); };
    }, [readPath]);

    useEffect(() => {
        if (!scrollOnUpdate.current) return;
        scrollOnUpdate.current = false;
        endRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    }, [messages]);

    function edit(text) { setBody(text); pendingId.current = null; }
    async function send(event) {
        event.preventDefault();
        const text = body.trim();
        if (!text || sending.current) return;
        sending.current = true;
        ++requestVersion.current;
        setBusy(true); setStatus('Enviando…'); setBody('');
        const id = pendingId.current || crypto.randomUUID();
        pendingId.current = id;
        scrollOnUpdate.current = true;
        setMessages(current => [...current, { id, sender, body: text, created_at: new Date().toISOString(), pending: true }]);
        try {
            const response = await apiFetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(sub ? { sub } : {}), body: text, message_id: id }) });
            const result = await response.json();
            if (!response.ok || !result.message?.id) throw Error(result.error || 'Não foi possível confirmar o envio.');
            lastMessage.current = result.message.id;
            setMessages(current => current.map(item => item.id === id ? result.message : item));
            pendingId.current = null;
            setStatus('Mensagem enviada.');
        } catch (error) {
            setMessages(current => current.filter(item => item.id !== id));
            setBody(text);
            setStatus(error instanceof Error ? error.message : 'Não foi possível enviar a mensagem.');
        } finally {
            ++requestVersion.current;
            sending.current = false;
            setBusy(false);
        }
    }
    return { messages, body, edit, status, busy, send, endRef };
}
