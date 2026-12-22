import {subjectKey} from './purchase-subjects.mjs';
// Public metadata only. Explicit request budget; no operational activation.
import {normalizeISBN} from './demand-data-adapter.mjs';
import {participantNames} from './latent-demand-adapter.mjs';
const source='국립중앙도서관 LOD https://lod.nl.go.kr/';
const prefix='PREFIX xsd: <http://www.w3.org/2001/XMLSchema#> PREFIX nlk: <http://lod.nl.go.kr/ontology/> PREFIX dct: <http://purl.org/dc/terms/> PREFIX dc: <http://purl.org/dc/elements/1.1/> PREFIX bibo: <http://purl.org/ontology/bibo/> PREFIX schema: <http://schema.org/> ';
const literal=x=>JSON.stringify(String(x));
const authority=x=>/^http:\/\/lod\.nl\.go\.kr\/resource\/KAC[A-Za-z0-9]+$/.test(x);
const field=x=>/^\d{3}(?:\.\d+)?$/.test(String(x))?String(x).slice(0,2):null;
const val=(r,k)=>r?.[k]?.value;
export function createExpertiseLOD({maxRequests,fetcher=globalThis.fetch,delayMs=2000}={}){
 if(!Number.isSafeInteger(maxRequests)||maxRequests<0||!Number.isFinite(delayMs)||delayMs<2000)throw Error('request budget');
 let requests=0,stopped=false,lastError=null;const cache=new Map();
 async function query(s){
 if(cache.has(s))return cache.get(s);
 if(stopped||requests>=maxRequests)return null;
 if(requests)await new Promise(r=>setTimeout(r,delayMs));
 requests++;
 try{
 const u='https://lod.nl.go.kr/sparql?'+new URLSearchParams({query:prefix+s,format:'application/sparql-results+json'});
 const res=await fetcher(u,{headers:{Accept:'application/sparql-results+json'},signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('HTTP '+res.status);
 const rows=(await res.json()).results.bindings;if(!Array.isArray(rows))throw Error('response');
 cache.set(s,rows);return rows;
 }catch(e){stopped=true;lastError=String(e?.message??e).slice(0,160);return null;}
 }
 async function identify(isbn){
 if(!normalizeISBN(isbn))return null;
 const rows=await query('SELECT DISTINCT ?a ?k ?term ?subjectLabel WHERE { ?b a nlk:Book; bibo:isbn '+literal(normalizeISBN(isbn))+' . OPTIONAL { ?b nlk:kdc ?k } OPTIONAL { ?b ?role ?a . VALUES ?role { dct:creator dct:contributor } } OPTIONAL { ?b nlk:keyword ?term } OPTIONAL { ?b dct:subject ?subject . ?subject <http://www.w3.org/2004/02/skos/core#prefLabel> ?subjectLabel } } LIMIT 100');
 if(!rows?.length||rows.length===100)return null;
 const values=k=>[...new Set(rows.map(r=>val(r,k)).filter(Boolean))];
 const ks=values('k');
 
 return {verified:true,kdc:ks.length===1&&field(ks[0])?ks[0]:null,authorities:values('a').filter(authority),subjectTerms:[...new Set([...values('term'),...values('subjectLabel')])],source};
 }
 async function findName(name){
 const rows=await query('SELECT DISTINCT ?a ?name WHERE { ?a <http://www.w3.org/2004/02/skos/core#prefLabel> ?name . FILTER(STR(?name) = '+literal(name)+') } LIMIT 21');
 if(!rows||rows.length>=21)return null;
 return [...new Set(rows.filter(r=>participantNames(val(r,'name')).includes(name)).map(r=>val(r,'a')).filter(authority))];
 }
 async function profile(id){
 if(!authority(id))return null;
 const rows=await query('SELECT DISTINCT ?p ?v WHERE { <'+id+'> ?p ?v . VALUES ?p { nlk:fieldOfActivity } } LIMIT 50');
 return rows?.map(r=>({property:val(r,'p'),value:val(r,'v')})).filter(x=>x.value)??null;
 }
 return {identify,profile,findName,stats:()=>({requests,stopped,lastError}),source};
}
 // Explicit verified subject terms supplied by existing subject mapping/reviewer.
export async function enrichExpertise(rows,lod){
 const prepared=[];
 for(const row of rows){
 const old=row.generalEvidence??{};
 const base={...row,generalEvidence:{...old,expertise:[]},expertiseConfirmedCount:null,expertiseTrace:[],expertiseMetrics:undefined};
 const local=row.subjectObservations??[];
 const namesKnown=participantNames(row.author);
 const mapped=namesKnown.length>0&&namesKnown.every(n=>authority(row.participantAuthorities?.[n]));
 const x=(row.expertiseInput?.verified===true?row.expertiseInput:null)??(lod.identify&&!(local.length&&mapped&&row.lodSubjectLookupComplete===true)?await lod.identify(row.isbn):null);
 if((!x||x.verified!==true)&&!local.length){prepared.push(base);continue;}
 const input=x?.verified===true?x:{};
 const cleanTerm=subjectKey;
 const observations=[...local,...(input.subjectTerms??[]).map(term=>({term,source:input.source??lod.source,proxy:false}))];
 const terms=new Set(observations.map(o=>cleanTerm(o.term)).filter(Boolean));
 if(!terms.size){prepared.push(base);continue;}
 const names=participantNames(row.author); const ids=[...new Set([...(input.authorities??[]),...names.map(n=>row.participantAuthorities?.[n])].filter(authority))],matches=[];
 const fallback=new Set(),hasUnmappedVerified=ids.length>0&&!row.participantAuthorities;
 if(lod.findName)for(const name of names){
 if(authority(row.participantAuthorities?.[name]))continue;
 // Mixed records need explicit name-to-authority mapping before fallback.
 if(hasUnmappedVerified)continue;const found=await lod.findName(name);if(found?.length===1&&!ids.includes(found[0])){ids.push(found[0]);fallback.add(found[0]);}}
 for(const id of ids){const profile=await lod.profile(id);for(const p of profile??[])if(p.property==='http://lod.nl.go.kr/ontology/fieldOfActivity'&&typeof p.value==='string'&&terms.has(cleanTerm(p.value)))matches.push({id,...p});}
 const evidence=[...new Map([...matches.map(m=>({verified:true,status:'confirmed',source:lod.source,detail:m.value+(fallback.has(m.id)?' [이름 일치·동명이인 가능]':''),authority:m.id,property:m.property,subjectEvidence:observations.filter(o=>cleanTerm(o.term)===cleanTerm(m.value))}))].map(e=>[JSON.stringify([e.authority??'',e.detail]),e])).values()];
 prepared.push({...base,generalEvidence:{...old,expertise:evidence},expertiseInput:{...input,authorities:ids},expertiseConfirmedCount:evidence.length||null});
 }
 return prepared;
}
export async function orderLODExpertise(rows,lod){return enrichExpertise(rows,lod);}
