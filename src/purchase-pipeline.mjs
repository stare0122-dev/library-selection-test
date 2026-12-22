import {classPopularityInput} from './yes24-popularity.mjs';
import {publicationCounts} from './purchase-tie-mix.mjs';
import {selectScoredPurchase} from './purchase-scoring.mjs';
import {approvedSubjectMapping} from './yes24-approved-mapping.mjs';
import {collectSubjects} from './purchase-subjects.mjs';
import {orderLODExpertise} from './purchase-expertise-lod.mjs';
import {generalObservations} from './purchase-general-observations.mjs';
import {isbnCandidates,discoverPurchase} from './purchase-discovery.mjs';
import {reviewPurchase} from './acquisition-review.mjs';
import {normalizeISBN} from './demand-data-adapter.mjs';
// Offline trial: reviewed ordering is supplied explicitly; discovery alone never grants eligibility.
export function purchasePipeline(){throw Error('폐기된 우선·일반선정 경로: purchaseScoredPipeline 사용 필요');}
export async function purchaseScoredPipeline(d,options,lod){
 const prepared=finishPurchase(d);
 const rows=options.expertise===true?(lod?await orderLODExpertise(prepared.general,lod):(()=>{throw Error('전문성 조회 연결 필요');})()):prepared.general;
 const result=selectScoredPurchase(rows,{...options,shares:options.shares??d.shares,publication:{...publicationCounts(prepared.discovery.raw.candidates),complete:prepared.discovery.raw.complete},popularityByClass:d.popularityLists?classPopularityInput(d.popularityLists,d.popularityScopeByClass):d.popularityByClass,ownedISBNs:d.ownedISBNs,approvedDuplicateISBNs:d.approvedDuplicateISBNs});
 return {...result,review:[...prepared.review,...result.review],discovery:prepared.discovery,checks:prepared.checks};
}
export async function purchasePipelineWithExpertise(){throw Error('폐기된 선정 경로: purchaseScoredPipeline 사용 필요');}
function finishPurchase(d){
 if(!Array.isArray(d.ownedISBNs)||d.holdingsVerified!==true||!d.holdingsSource?.trim())throw Error('소장 목록 확인 필요');
 const raw=isbnCandidates(d.isbnPages??[],d.period);
 const context={...d.context,now:new Date(d.context?.now??Date.now())};
 if(!Number.isFinite(context.now.getTime()))throw Error('기준일 확인 필요');
 const found=discoverPurchase({newBooks:raw.candidates,routeISBNs:d.routeISBNs,bibliography:d.bibliography,context});
 const candidates=new Map(found.candidates.map(x=>[x.isbn,x])),bib=new Map((d.bibliography??[]).map(x=>[normalizeISBN(x.isbn),x]));
 const rawByISBN=new Map(raw.candidates.map(x=>[x.isbn,x]));
 const review=[...raw.review,...found.review],checks=[];
 const prepare=(rows,phase)=>rows.flatMap(r=>{
 const isbn=normalizeISBN(r.isbn),c=candidates.get(isbn),b=bib.get(isbn);
 if(!c||!b){review.push({isbn,phase,reason:'발굴 후보 또는 독립 서지 미확인'});return [];}
 const check=reviewPurchase(b.acquisition??{});
 checks.push({isbn,phase,check});
 if(check.results.some(x=>['review','conflict'].includes(x.status))||b.acquisition?.conflicts?.length){review.push({isbn,phase,reason:'배제 기준 또는 서지 충돌 검토'});return [];}
 if(r.eligible!==true||r.eligibilityVerified!==true||typeof r.reviewSource!=='string'||!r.reviewSource.trim()){review.push({isbn,phase,reason:'담당자 적격 확인 필요'});return [];}
 return [{...c,subjectObservations:collectSubjects(rawByISBN.get(isbn),b,d.subjectCategoryMapping??approvedSubjectMapping),...(d.generalHoldings?{generalObservations:generalObservations(b,d.generalHoldings.rows,d.generalHoldings)}:{}),...(b.generalEvidence!==undefined?{generalEvidence:b.generalEvidence}:{}),...(b.expertiseInput?{expertiseInput:b.expertiseInput}:{}),title:b.title,...(b.author!==undefined?{author:b.author}:{}),...(b.participantAuthorities?{participantAuthorities:b.participantAuthorities}:{}),publicationGroup:rawByISBN.get(isbn)?.conflict?null:rawByISBN.get(isbn)?.addCode?.slice(-3)??null,kdcClass:b.kdcClass,kdcGroup:b.kdcGroupVerified===true&&b.kdcGroupSource?.trim()?b.kdcGroup:null,price:b.price,priceVerified:b.priceVerified,priceSource:b.priceSource,bibliographySource:b.source,eligible:true,eligibilityVerified:true,reviewSource:r.reviewSource}];
 });
 const general=prepare(d.reviewedOrder??[...(d.priority??[]),...(d.general??[])],'scored');return {general,discovery:{...found,raw},checks,review};
}
