import {taskBudget} from './task-budget.mjs';
import {normalizeISBN} from './demand-data-adapter.mjs';
export function salePointEvidence(response,isbn){
 const id=normalizeISBN(isbn);
 if(!id||response?.success!==true||!Array.isArray(response.data?.items))return {isbn:id,status:'unknown'};
 const matches=response.data.items.filter(x=>normalizeISBN(x.isbn13)===id);
 if(matches.length!==1)return {isbn:id,status:'unknown'};
 const value=matches[0].salePoint;
 return Number.isSafeInteger(value)&&value>=0?{isbn:id,status:'observed',value}:{isbn:id,status:'unknown'};
}
export async function lookupSalePoint(isbn,request){
 const id=normalizeISBN(isbn);if(!id)throw Error('invalid ISBN');
 return salePointEvidence(await request('goods/itemDetail',{searchType:'ISBN13',query:id,detail:'Y'}),id);
}
export function compareSalesOrder(items){
 const points=items.map(x=>x.salePoint);
 if(points.length<2||points.some(x=>!Number.isSafeInteger(x)||x<0))return {verified:false,reason:'missing sample'};
 return {verified:points.every((x,i)=>i===0||points[i-1]>=x),count:points.length};
}

// Reserve before every outbound request using the existing institution-wide atomic ledger.
export async function probeSalePoint({budget,key,categoryId,olderISBN,fetcher=fetch,wait=ms=>new Promise(r=>setTimeout(r,ms))}){
 if(!budget||typeof budget.reserve!=='function'||!key||!/^\d+$/.test(categoryId)||!normalizeISBN(olderISBN))throw Error('verified budget, secret and sample required');
 const task=taskBudget(budget);
 const started=Date.now();let calls=0;
 async function request(path,params){
 if(calls>=3||Date.now()-started>880000)throw Error('probe limit');
 if(calls)await wait(2000);
 await task.reserve('api',1);calls++;
 const r=await fetcher('https://apis.yes24.com/v1/'+path+'?'+new URLSearchParams(params),{headers:{'X-Api-Key':key},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const reader=r.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000)throw Error('response limit');chunks.push(value);}}finally{await reader.cancel();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
 }
 const r=await request('category/newproduct',{categoryId,sort:'Sales',page:1,pageSize:10,detail:'Y'});
 if(r?.success!==true||!Array.isArray(r.data?.items))throw Error('invalid list');
 const items=r.data.items,first=items.find(x=>normalizeISBN(x.isbn13));
 if(!first)throw Error('no sample');
 const recent=await lookupSalePoint(first.isbn13,request),older=await lookupSalePoint(olderISBN,request);
 return {calls,order:compareSalesOrder(items),recentStatus:recent.status,olderStatus:older.status,samePoint:recent.status==='observed'&&recent.value===first.salePoint};
}
