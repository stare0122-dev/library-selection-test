import {taskBudget} from '../src/task-budget.mjs';
import {yes24Scopes,yes24RankList} from '../src/rank-supply-adapters.mjs';
import {latestCompletedMonth} from '../src/demand-data-adapter.mjs';

export async function collectYes24Ranks({key,budget,now=new Date(),fetcher=fetch,wait=ms=>new Promise(r=>setTimeout(r,ms)),log=()=>{},requestBudget=600}={}){
if(!key||typeof budget?.reserve!=='function')throw Error('missing secret or persistent budget');
const task=taskBudget(budget);
if(!Number.isInteger(requestBudget)||requestBudget<1||requestBudget>600)throw Error('invalid API budget');
const month=latestCompletedMonth(now),[y,m]=month.split('-').map(Number),date=month+'-'+new Date(Date.UTC(y,m,0)).getUTCDate();
let requests=0;const started=Date.now();
async function get(path,params={}){
 if(requests>=requestBudget||Date.now()-started>880000)throw Error('request limit');
 await task.reserve('api',1);
 requests++;
 log('API_REQUEST_COUNT',requests);
 const r=await fetcher('https://apis.yes24.com/v1/category/'+path+'?'+new URLSearchParams(params),{headers:{'X-Api-Key':key},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const reader=r.body.getReader();let size=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000)throw Error('response limit');chunks.push(value);}}finally{await reader.cancel();}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
const scopes=yes24Scopes(await get('list'));
if(!scopes.length)throw Error('no verified scopes');
const lists=[];
await wait(1000);
for(const scope of scopes){
 try{
 const response=await get('bestsellerMonthly',{categoryId:scope.categoryId,date,page:1,pageSize:scope.pageSize,detail:'N'});
 const list=yes24RankList(response,{...scope,month,verified:true,rankVerified:true,classificationVerified:true});
 if(list)lists.push(list);
 log('SCOPE',scope.categoryId,list?.rows.length??'unavailable');
 }catch(e){log('UNAVAILABLE',scope.categoryId,e.name);break;}
 await wait(2000);
}
if(!lists.length)throw Error('no usable ranks');
return lists;
}
