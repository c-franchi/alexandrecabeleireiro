import { queryOptions } from '@tanstack/react-query';
import { publicRequest } from './salon.functions';
export const siteQuery=queryOptions({queryKey:['salon-site'],queryFn:async()=>{
 const result=await publicRequest({data:{path:'/api/site',method:'GET'}});
 if(result.status!==200)throw new Error('Não foi possível carregar o site.');
 return result.body;
},staleTime:30000});
