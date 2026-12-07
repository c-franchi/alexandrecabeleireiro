import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
const requestSchema=z.object({path:z.string().startsWith('/api/').max(1000),method:z.enum(['GET','POST','PUT','PATCH','DELETE']).default('GET'),body:z.unknown().optional()});
export const publicRequest=createServerFn({method:'POST'}).inputValidator(requestSchema).handler(async({data})=>{
  const {publicDispatch}=await import('./salon.server.js');
  const result = await publicDispatch(data);
  if (data.path === '/api/site' && data.method === 'GET' && result.status === 200 && result.body?.brand) {
    const { configuredSalonPix } = await import('./salon-pix.server.js');
    return { ...result, body: { ...result.body, salonPix: configuredSalonPix(result.body.brand) } };
  }
  return result;
});
export const protectedRequest=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(requestSchema).handler(async({data,context})=>{
  const {privateDispatch}=await import('./salon.server.js');
  return privateDispatch(data,context);
});
