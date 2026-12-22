import {reviewTypes,typeSettings} from './type-settings.mjs';
import {evaluateExclusion} from './shared-exclusion.mjs';
// Input fields must be verified for this edition by the caller. No inference from title.
export function reviewAcquisition(workflow,record={},options={}){
 if(!['purchase','wish','donation'].includes(workflow))throw Error('invalid acquisition workflow');
 const evidence=Array.isArray(record.evidence)?[...record.evidence]:[];
 const year=options.year;
 const fields=record.fields??{};
 const read=k=>{const f=fields[k];return f?.verified===true&&typeof f.source==='string'&&f.source.trim()?f:null;};
 const add=(key,met,f,detail)=>evidence.push({key,status:met?'confirmed':'notMet',verified:true,source:f.source,detail});
 const price=read('price'),pub=read('publicationYear'),computer=read('computer'),pages=read('pages'),audience=read('childAudience');
 if(workflow==='wish'&&Number.isSafeInteger(price?.value)&&price.value>=0)add('wishPrice',price.value>=70000,price,(price.proxy?'예정가격(대체지표) ':'확인 정가 ')+price.value+'원');
 if(workflow!=='purchase'&&Number.isSafeInteger(year)&&Number.isSafeInteger(pub?.value)&&pub.value>0&&pub.value<=year&&typeof computer?.value==='boolean'){
 const age=year-pub.value+1,limit=computer.value?2:5;
 add(workflow==='wish'?'wishAge':'donationAge',age>=limit,{source:pub.source+' / '+computer.source},'발행년도 포함 '+age+'년 / 기준 '+limit+'년');
 }
 if(Number.isSafeInteger(pages?.value)&&pages.value>0&&typeof audience?.value==='boolean')add('booklet',pages.value<50,{source:pages.source+' / '+audience.source},pages.value+'면');
 const pamphlet=read('pamphlet');if(typeof pamphlet?.value==='boolean')add('pamphlet',pamphlet.value,pamphlet,'팸플릿 형태 확인');
 const types=reviewTypes((record.types??[]).map(t=>({...t,size:t.size??read('size')?.value})),typeSettings(options.typeEdits??[]),options);
 for(const t of types.results.filter(t=>t.mode==='exclude'))evidence.push({key:'bindingType',status:'confirmed',verified:true,source:t.source,detail:t.detail});
 return {...evaluateExclusion(workflow,{evidence,childAudience:audience?.value===true,localRoute:options.localRoute===true,retentionException:options.retentionException===true}),types,bibliography:{fields,observations:record.observations??{},conflicts:record.conflicts??[]}};
}
export const reviewPurchase=(record,options)=>reviewAcquisition('purchase',record,options);
export const reviewWish=(record,options)=>reviewAcquisition('wish',record,options);
export const reviewDonation=(record,options)=>reviewAcquisition('donation',record,options);
