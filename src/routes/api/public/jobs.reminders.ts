import {createFileRoute} from '@tanstack/react-router';
export const Route=createFileRoute('/api/public/jobs/reminders')({server:{handlers:{POST:async({request})=>{
 const secret=process.env['REMINDER_JOB_SECRET'];if(!secret||request.headers.get('authorization')!==`Bearer ${secret}`)return Response.json({error:'Acesso negado'},{status:403});
 const {reminderJob}=await import('@/lib/salon-notifications.server');return Response.json(await reminderJob());
}}}});
