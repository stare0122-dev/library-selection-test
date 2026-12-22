// Shared evidence evaluation; no external requests or final decisions.
const common=['contentAccuracy','orthography','languageAccess','cumulativeEdition','alternativeMedia','booklet','pamphlet','designation','adultRestriction','promotion','sharedUseDifficulty','roomSuitability','bindingType','genre','otherUnsuitable'];
const scope={purchase:common,wish:[...common,'wishPrice','wishAge'],donation:[...common,'donationAge','damage'],disposal:common};
export const disposalMapping=Object.freeze({contentAccuracy:3,orthography:3,languageAccess:3,cumulativeEdition:5,alternativeMedia:5});
export function evaluateExclusion(workflow,input={}){
 if(!Object.hasOwn(scope,workflow))throw Error('unknown workflow');
 const evidence=Array.isArray(input.evidence)?input.evidence:[];
 const results=scope[workflow].map(key=>{
 const rows=evidence.filter(e=>e?.key===key&&e.verified===true&&typeof e.source==='string'&&e.source.trim()&&typeof e.detail==='string'&&e.detail.trim()&&['confirmed','notMet'].includes(e.status));
 const positive=rows.filter(e=>e.status==='confirmed'),negative=rows.filter(e=>e.status==='notMet');
 const exception=(input.localRoute===true&&workflow==='purchase'&&!['designation','adultRestriction'].includes(key))||(key==='booklet'&&input.childAudience===true)||(workflow==='donation'&&input.retentionException===true&&['donationAge'].includes(key));
 return {key,status:exception?'exception':positive.length&&negative.length?'conflict':positive.length?'review':negative.length?'notMet':'unknown',evidence:rows};
 });
 return {workflow,results,finalDecision:false};
}
export function disposalExclusion(input){
 const result=evaluateExclusion('disposal',input);
 return {verified:true,grounds:result.results.filter(x=>x.status==='review'&&Object.hasOwn(disposalMapping,x.key)).flatMap(x=>x.evidence.filter(e=>e.status==='confirmed').map(e=>({clause:disposalMapping[x.key],source:e.source,detail:e.detail,key:x.key}))),results:result.results,references:result.results.filter(x=>x.status==='review'&&!Object.hasOwn(disposalMapping,x.key))};
}
