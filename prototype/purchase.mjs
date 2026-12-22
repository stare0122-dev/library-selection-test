import {createExpertiseLOD} from '../src/purchase-expertise-lod.mjs';
import {purchaseScoredPipeline} from '../src/purchase-pipeline.mjs';
import {historicalMix} from '../src/purchase-historical-mix.mjs';
import {classMix} from '../src/purchase-class-mix.mjs';
const $=id=>document.getElementById(id);
const shareIds=Array.from({length:10},(_,i)=>'share'+i);
function render(){
 $('popularityValue').value=$('popularity').value;$('publicationValue').value=String(100-Number($('popularity').value));
 const s=Number($('supply').value),t=$('total').valueAsNumber;
 for(const [id,v] of Object.entries({supplyValue:s,loanValue:100-s}))$(id).value=String(v);
 const valid=Number.isSafeInteger(t)&&t>=0;
 $('status').textContent=valid?'':'총예산을 0 이상의 정수로 입력하세요.';
}
for(const id of ['total','expertise','supply','popularity',...shareIds])$(id).addEventListener('input',render);
render();

let revision=0;
for(const id of ['total','expertise','supply','data','popularity',...shareIds])$(id).addEventListener('input',()=>{revision++;$('result').textContent='';});
$('run').onclick=async()=>{
 const token=++revision;$('result').textContent='';
 try{
 const file=$('data').files[0];if(!file)throw Error('검증된 입력 파일 필요');
 const d=JSON.parse(await file.text());if(token!==revision)return;
 const mix=d.supply&&d.loans?classMix({supply:d.supply,loans:d.loans,supplyShare:Number($('supply').value)}):null;
 if(Object.hasOwn(d,'isbnPages')){
 const shares=shareIds.map(id=>$(id).value===''?NaN:Math.round($(id).valueAsNumber*100));
 if(shares.some(x=>!Number.isInteger(x)||x<0||x>10000)||shares.reduce((a,b)=>a+b,0)!==10000)throw Error('주류별 비율을 입력하세요 (합계 100%)');
 const options={shares,popularityShare:Number($('popularity').value),total:$('total').valueAsNumber,expertise:$('expertise').checked};
 // Offline preview only: no network access until operational conditions are confirmed.
 const fixture=d.expertisePreview;
 const lod=options.expertise&&fixture?.enabled===true?createExpertiseLOD({maxRequests:fixture.maxRequests,fetcher:async u=>{
 const query=new URL(u).searchParams.get('query');
 const match=(fixture.responses??[]).find(x=>x.query===query);
 return {ok:!!match,json:async()=>({results:{bindings:match?.bindings??[]}})};
 }}):null;
 const result=await purchaseScoredPipeline(d,options,lod);
 if(lod)result.expertisePreview={mode:'offline-fixture',...lod.stats()};
 if(token!==revision)return;
 $('result').textContent=JSON.stringify({...result,referenceMix:mix},null,2);
 $('status').textContent='발굴 '+result.discovery.candidates.length+'건 · 편성 '+result.selected.length+'건 · 담당자 확인 필요';
 return;
 }
 throw Error('통합 점수제용 독립 서지 및 ISBN 입력 필요');
 }catch(e){if(token===revision)$('status').textContent=e.message;}
};

let historicalVisible=false;
function showHistorical(){
 if(!historicalVisible)return;
 const mix=classMix({...historicalMix,supplyShare:Number($('supply').value)});
 $('historicalResult').textContent=JSON.stringify({mode:'historical-reference-only',supplySource:historicalMix.supply.source,loanSource:historicalMix.loans.source,mix},null,2);
}
$('historical').onclick=()=>{historicalVisible=true;showHistorical();};
$('supply').addEventListener('input',showHistorical);
