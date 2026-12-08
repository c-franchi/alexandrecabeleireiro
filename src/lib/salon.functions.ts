import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
const requestSchema=z.object({path:z.string().startsWith('/api/').max(1000),method:z.enum(['GET','POST','PUT','PATCH','DELETE']).default('GET'),body:z.unknown().optional()});
export const publicRequest=createServerFn({method:'POST'}).inputValidator(requestSchema).handler(async({data})=>{
  const {publicDispatch}=await import('./salon.server.js');
  return publicDispatch(data);
});
export const protectedRequest=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(requestSchema).handler(async({data,context})=>{
  const {privateDispatch}=await import('./salon.server.js');
  const { getRequest } = await import('@tanstack/react-start/server');
  const request = getRequest() as Request & { waitUntil?: (task: Promise<void>) => void };
  return privateDispatch(data,{...context,waitUntil:request.waitUntil?.bind(request)});
});
