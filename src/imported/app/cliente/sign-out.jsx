import { Button } from '@/components/ui/button';
import { apiFetch as fetch } from '@/imported/api-client';
'use client';
import { unsubscribePush } from '@/imported/app/unsubscribe-push';
export default function SignOut({ label = 'Sair', returnTo = '/' } = {}) { return <Button className="button outline" type="button" onClick={async () => { await unsubscribePush(); await fetch('/api/auth/logout', { method: 'POST' }); window.location.assign(returnTo); }}>{label}</Button>; }
