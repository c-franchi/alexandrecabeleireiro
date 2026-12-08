import {beforeEach,expect,it,vi} from 'vitest';
import {privateDispatch} from '@/lib/salon.server';
import {parsePortfolioMedia} from '@/lib/portfolio-media.server';

type Data=Record<string,unknown>;
const s=vi.hoisted(()=>({sign:vi.fn(),upload:vi.fn(),remove:vi.fn()}));
vi.mock('@/integrations/supabase/client.server',()=>({supabaseAdmin:{storage:{from:()=>({createSignedUrl:s.sign})}}}));
const first={type:'image/png',base64:'iVBORw0KGgo='},second={type:'image/jpeg',base64:'/9j/2Q=='};
const store:Data[]=[];
function client(admin:boolean){
 const rows=(table:string)=>{
  const source=table==='portfolio'?store:table==='settings'?[{key:'plan',value:'"premium"'}]:table==='profiles'?[{id:'salon-user',name:'Pessoa Teste',phone:'16999990000'}]:[];
  let found=source as Data[],values:Data|null=null;
  const run=()=>{if(values)found.forEach(item=>Object.assign(item,values));return {data:found,error:null};};
  const q={select:()=>q,order:()=>q,
   eq:(key:string,value:unknown)=>{found=found.filter(item=>item[key]===value);return q;},
   insert:async (item:Data)=>{store.push(item);return {error:null};},
   update:(item:Data)=>{values=item;return q;},
   maybeSingle:async()=>({data:run().data[0]||null,error:null}),
   then:(resolve:(out:object)=>void)=>resolve(run()),
  };
  return q;
 };
 return {from:rows,auth:{getUser:async()=>({data:{user:{id:'salon-user'}}})},rpc:async()=>({data:admin,error:null}),storage:{from:()=>({upload:s.upload,remove:s.remove})}};
}
const request=(method:string,body:Data={},admin=true)=>privateDispatch({path:'/api/admin/portfolio',method,body},{supabase:client(admin)});
beforeEach(()=>{
 store.length=0;vi.clearAllMocks();
 s.upload.mockResolvedValue({error:null});
 s.remove.mockResolvedValue({error:null});
 s.sign.mockImplementation(async (key:string)=>({data:{signedUrl:'/test-signed/'+key}}));
});

it('persists the pair in the normal portfolio workflow and signs both photos',async()=>{
 const result=await request('POST',{title:'Mechas',category:'Coloração',sort_order:'12',image_mode:'pair',before:first,after:second});
 expect(result).toMatchObject({status:200,body:{id:expect.any(String)}});
 expect(s.upload).toHaveBeenCalledTimes(2);
 expect(store[0]).toMatchObject({sort_order:12});
 const pair=parsePortfolioMedia(store[0]?.['image_key']);
 const feed=await request('GET');
 expect(feed).toMatchObject({status:200,body:[{title:'Mechas',image_mode:'pair',before_url:'/test-signed/'+pair.before,after_url:'/test-signed/'+pair.after}]});
 expect(feed.body[0]).not.toHaveProperty('image_key');
});
it('keeps visibility controls and existing single photos without rewriting media',async()=>{
 store.push({id:'pre-existing',title:'Corte',image_key:'pre-existing/photo.jpg',active:1});
 expect(await request('PATCH',{id:'pre-existing',active:false})).toMatchObject({status:200});
 expect(store[0]).toMatchObject({active:0,image_key:'pre-existing/photo.jpg'});
 expect(s.upload).not.toHaveBeenCalled();
});
it('rejects incomplete pairs before uploads and protects the admin endpoint',async()=>{
 expect((await request('POST',{title:'Mechas',image_mode:'pair',before:first})).status).toBe(400);
 expect((await request('POST',{title:'Mechas',image_mode:'pair',before:first,after:second},false)).status).toBe(403);
 expect(s.upload).not.toHaveBeenCalled();
});
it('leaves the work unpublished when the second upload fails',async()=>{
 s.upload.mockResolvedValueOnce({error:null}).mockResolvedValueOnce({error:{code:'test-upload-error'}});
 expect((await request('POST',{title:'Mechas',image_mode:'pair',before:first,after:second})).status).toBe(409);
 expect(store).toHaveLength(0);
 expect(s.remove).toHaveBeenCalledTimes(1);
 expect(s.remove.mock.calls[0]?.[0]).toHaveLength(1);
});
