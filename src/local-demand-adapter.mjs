import {normalizeISBN} from './demand-data-adapter.mjs';
const validMonth=m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5));
const validCount=n=>Number.isSafeInteger(n)&&n>=0;
// Rows must be distinct source rows, not expanded local holdings.
export function aggregateLoans(rows){
  const counts=Object.create(null);
  let invalid=0;
  for(const row of rows){
    const isbn=normalizeISBN(row.isbn);
    if(!isbn||!validCount(row.count)){invalid++;continue;}
    counts[isbn]=(counts[isbn]??0)+row.count;
    if(!validCount(counts[isbn]))throw new Error('count overflow');
  }
  return {counts,invalid};
}
// One library only; cumulative snapshots already aggregated by ISBN.
export function estimateLocalThreeYear(isbn,snapshots,month,heldWithinThreeYears=false){
  isbn=normalizeISBN(isbn);
  if(!validMonth(month))throw new Error('invalid month');
  const target=index(month)-36;
  const rows=isbn?snapshots.filter(s=>validMonth(s.month)&&s.month<=month&&s.complete===true&&s.counts&&Object.hasOwn(s.counts,isbn)&&validCount(s.counts[isbn])).sort((a,b)=>b.month.localeCompare(a.month)):[];
  if(new Set(rows.map(s=>s.month)).size!==rows.length)throw new Error('duplicate snapshot month');
  if(!rows.length)return {raw:null,evaluation:0,status:'unknown',currentMonth:null,baselineMonth:null};
  const current=rows[0];
  const older=rows.slice(1).sort((a,b)=>Math.abs(index(a.month)-target)-Math.abs(index(b.month)-target)||a.month.localeCompare(b.month));
  const baseline=older.find(s=>index(s.month)===target)??(heldWithinThreeYears?null:older[0]);
  const raw=current.counts[isbn]-(baseline?baseline.counts[isbn]:0);
  return {raw,evaluation:Math.max(0,raw),status:baseline?(index(baseline.month)===target?'difference':'nearestBaseline'):heldWithinThreeYears?'recentHoldingTotal':'missingBaselineTotal',currentMonth:current.month,baselineMonth:baseline?.month??null,currentCount:current.counts[isbn],baselineCount:baseline?baseline.counts[isbn]:null,stale:current.month!==month};
}
// Regional completed monthly lists: all required libraries must be present.
export function regionalLookup(isbn,snapshots,month,libraryIds){
  isbn=normalizeISBN(isbn);
  if(!isbn||!validMonth(month)||!libraryIds.length||new Set(libraryIds).size!==libraryIds.length)return {count:null,status:'unknown'};
  let count=0,listed=false;
  for(const id of libraryIds){
    const matches=snapshots.filter(s=>s.libraryId===id&&s.month===month&&s.complete===true);
    if(matches.length!==1||!matches[0].counts)return {count:null,status:'unknown'};
    const counts=matches[0].counts;
    if(Object.hasOwn(counts,isbn)){if(!validCount(counts[isbn]))return {count:null,status:'unknown'};count+=counts[isbn];listed=true;}
  }
  return {count:listed?count:null,evaluationCount:count,status:listed?'available':'notListed'};
}

export function localPeriodDisplay(local){
 const current=local?.currentMonth??null,baseline=local?.baselineMonth??null;
 const months=validMonth(current)&&validMonth(baseline)?index(current)-index(baseline):null;
 const label=months!==null?(months===36?'최근 3년 대출실적':'대체 기간 대출실적 · '+months+'개월'):local?.status==='recentHoldingTotal'?'소장 이후 누적 대출실적':local?.raw!=null?'누적 대출실적 · 기간 미확인':'미확인';
 return {currentMonth:current,baselineMonth:baseline,months,label,exactThreeYears:months===36,detail:baseline&&current?baseline+' ~ '+current+' · '+label:label,stale:local?.stale===true};
}
