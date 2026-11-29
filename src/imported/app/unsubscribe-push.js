import { apiFetch as fetch } from '@/imported/api-client';
export async function unsubscribePush() {
    try {
        const registration = await Promise.race([navigator.serviceWorker?.getRegistration?.(), new Promise(r => setTimeout(() => r(undefined), 1500))]);
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) {
            await Promise.race([fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: subscription.endpoint }) }), new Promise(r => setTimeout(r, 2000))]);
            await subscription.unsubscribe();
        }
    }
    catch { }
}
