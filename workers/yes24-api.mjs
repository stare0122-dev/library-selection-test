import {institutionBudget} from './budget-client.mjs';
import {taskBudget} from '../src/task-budget.mjs';
import {collectPopularity} from '../src/yes24-popularity.mjs';
export async function runPopularity(env,{categoryId,pageBudget=1},{fetcher=fetch,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(env.YES24_LIVE_ENABLED!=='true'||!env.YES24_API_KEY)throw Error('live API disabled');
 const budget=taskBudget(institutionBudget(env));let calls=0;const started=Date.now();
 return collectPopularity({categoryId,pageBudget,request:async(path,params)=>{
 if(path!=='newproduct'||Date.now()-started>880000)throw Error('request rejected');
 if(calls)await wait(2000);
 await budget.reserve('api',1);calls++;
 const r=await fetcher('https://apis.yes24.com/v1/category/newproduct?'+new URLSearchParams(params),{headers:{'X-Api-Key':env.YES24_API_KEY},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok||!r.body)throw Error('upstream failed');
 const reader=r.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000)throw Error('response limit');chunks.push(value);}}finally{await reader.cancel();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return JSON.parse(new TextDecoder().decode(bytes));
 }});
}
export default {async fetch(request,env){
 if(request.method!=='POST'||new URL(request.url).pathname!=='/popularity')return new Response(null,{status:404});
 if(env.YES24_LIVE_ENABLED!=='true'||!env.INTERNAL_API_TOKEN||request.headers.get('Authorization')!=='Bearer '+env.INTERNAL_API_TOKEN)return new Response(null,{status:403});
 try{const raw=await request.text();if(raw.length>4096)throw Error('input limit');const {categoryId,pageBudget}=JSON.parse(raw);return Response.json(await runPopularity(env,{categoryId,pageBudget}));}
 catch{return Response.json({error:'request rejected'},{status:409});}
}};
