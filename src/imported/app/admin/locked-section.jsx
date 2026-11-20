import { Lock } from 'lucide-react';
import { plans, upgradeUrl } from '@/imported/lib/plans';
export default function LockedSection({ plan }) {
    return <section className="form-panel full locked-section"><Lock size={34} aria-hidden="true"/><h2>Disponível no plano {plans[plan].name}</h2><p>Este módulo não faz parte do seu plano atual. Solicite upgrade no AgendaAÍ Pro para liberar.</p><a className="button" href={upgradeUrl} target="_blank" rel="noreferrer">Solicitar upgrade</a></section>;
}
