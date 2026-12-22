import {valueSupply} from './value-supply.mjs';
import {workDemandTotals} from './work-demand-totals.mjs';
import {classPopularity} from './class-popularity.mjs';
import {normalizeISBN,latestCompletedMonth,connectDemand} from './demand-data-adapter.mjs';
import {estimateLocalThreeYear,regionalLookup,localPeriodDisplay} from './local-demand-adapter.mjs';
import {popularAuthor,persistentTopic} from './latent-demand-adapter.mjs';
import {evaluateDemand} from './integrated-demand.mjs';
const unknown={status:'unknown',source:'',detail:'미확인'};
const verified=(rows,isbn)=>Array.isArray(rows)?rows.filter(r=>isbn&&normalizeISBN(r.isbn)===isbn&&r.verified===true&&typeof r.source==='string'&&r.source.trim()&&typeof r.detail==='string'&&r.detail.trim()).map(r=>({status:'confirmed',source:r.source,detail:r.detail})):[];
function monthsEnding(month,n){const [y,m]=month.split('-').map(Number);return Array.from({length:n},(_,i)=>new Date(Date.UTC(y,m-n+i,1)).toISOString().slice(0,7));}
export function workflowDemand(record,context={},workflow='move'){
  if(!['purchase','move','return','disposal'].includes(workflow))throw new Error('unknown workflow');
  const month=latestCompletedMonth(context.now??new Date()),isbn=normalizeISBN(record.isbn);
  const workIDs=context.workISBNsByISBN?.get(isbn)??[];
  const workTotals=workflow==='purchase'&&workIDs.length>1?workDemandTotals(workIDs,context,month):null;
  const identity=context.latentSupply?.identityByISBN?.get(isbn);
  const candidate=identity?{...record,...identity}:record;
  const rankLists=context.latentSupply?.rankLists??context.rankLists??[];
  const national=connectDemand(record,{snapshot:context.national,month,qualifyNational:context.qualifyNational});
  const regional=regionalLookup(isbn,context.regional??[],month,context.libraryIds??[]);
  const local=estimateLocalThreeYear(isbn,context.local??[],month,record.heldWithinThreeYears===true);
  const sales=verified((context.sales??[]).filter(r=>r.month===month&&r.source==='YES24'&&typeof context.qualifySales==='function'&&context.qualifySales(r)===true),isbn);
  const supplied=context.valueSupply?.lookup(isbn)??{};
  const recommendationAward=verified([...(context.recommendationAward??[]),...(supplied.recommendationAward??[])],isbn);
  const localValue=verified([...(context.localValue??[]),...(supplied.localValue??[])].filter(r=>['content','author','publisher'].includes(r.type)),isbn);
  const evidence={...national.evidence,localThreeYear:local.raw,andongLoan:[regional.status==='notListed'?{status:'notMet',source:'안동지역',detail:'목록 미등재'}:regional.status==='available'&&context.qualifyRegional?.(regional)===true?{status:'confirmed',source:'안동지역',detail:month+' '+regional.count+'회'}:unknown],sales,recommendationAward,localValue,popularAuthor:[popularAuthor(candidate,rankLists,monthsEnding(month,3))],persistentTopic:['national','andong'].map(source=>persistentTopic(candidate,rankLists,monthsEnding(month,6),source))};
  // Purchase uses independent routes, never stack score.
  if(workflow==='purchase'){
    delete evidence.persistentTopic;delete evidence.andongLoan;delete evidence.localThreeYear;delete evidence.localValue;
    const popularity=classPopularity(record,context.classRankLists,month,workIDs);
    for(const [key,items] of Object.entries(popularity.items))if(['nationalLoan','sales'].includes(key)&&items.some(x=>x.status==='confirmed'))evidence[key]=[...(evidence[key]??[]),...items];
    return {workflow,month,evidence,workIDs,workTotals,routes:Object.entries(evidence).filter(([,v])=>v.some?.(r=>r.status==='confirmed')).map(([k])=>k)};
  }
  const popularity=classPopularity(record,context.classRankLists,month,[]);
  for(const [key,items] of Object.entries(popularity.items))evidence[key]=items;
  return {workflow,month,evidence,popularity,demand:evaluateDemand(evidence),national:national.national,regional,local,localPeriod:localPeriodDisplay(local),workIDs,workTotals};
}
