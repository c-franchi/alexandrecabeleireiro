import { Button } from '@/components/ui/button';
'use client';
import { useEffect, useState } from 'react';
import Link from '@/imported/link';
const KEY = 'agendaai-privacy-notice-v1';
export default function PrivacyNotice() {
    const [visible, setVisible] = useState(false);
    useEffect(() => { try {
        setVisible(localStorage.getItem(KEY) !== 'acknowledged');
    }
    catch {
        setVisible(true);
    } }, []); // eslint-disable-line react-hooks/set-state-in-effect
    function acknowledge() {
        try {
            localStorage.setItem(KEY, 'acknowledged');
        }
        catch { }
        setVisible(false);
        window.dispatchEvent(new Event('agendaai-privacy-acknowledged'));
    }
    if (!visible)
        return null;
    return <aside className="privacy-notice" aria-label="Aviso de privacidade"><div><strong>Sua privacidade</strong><p>Usamos apenas armazenamento necessário para login, segurança e funcionamento da agenda. Leia a <Link href="/politica-de-privacidade">Política de Privacidade</Link> e os <Link href="/termos-de-servico">Termos de Serviço</Link>. Notificações push são opcionais e só são ativadas por você.</p></div><Button type="button" onClick={acknowledge}>Entendi</Button></aside>;
}
