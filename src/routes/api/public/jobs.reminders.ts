import {createFileRoute} from '@tanstack/react-router';
import {authenticateCronRequest} from '@/integrations/supabase/cron-auth';
export const Route=createFileRoute('/api/public/jobs/reminders')({staticData: { sitemap: false },server:{handlers:{POST:async({request})=>{
 const denied=await authenticateCronRequest(request);if(denied)return denied;
 const {reminderJob}=await import('@/lib/salon-notifications.server');return Response.json(await reminderJob());
}}}});
