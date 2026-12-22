// Only verified work/author/topic identities from upstream are accepted.
const unknown=()=>({status:'unknown',source:'',detail:'근거 미확인'});
const evidence=(source,detail)=>({status:'confirmed',source,detail});
function windowRows(lists,months,source){
  if(new Set(months).size!==months.length)return null;
  const selected=months.map(month=>lists.filter(x=>x.month===month&&x.source===source&&x.complete===true));
  if(selected.some(x=>x.length!==1||!Array.isArray(x[0].rows)))return null;
  return selected.map(x=>x[0].rows.filter(r=>Number.isInteger(r.rank)&&r.rank>=1&&r.rank<=200));
}
export function participantNames(value){
 return [...new Set(String(value??'').normalize('NFKC').split(/[;,，；\/·ㆍ]/).map(s=>s.trim().replace(/^(?:지음|글|그림|옮김|번역|저자|저|엮음|편저|감수)\s*[:：]?\s+/,'').replace(/\s+(?:지음|글|그림|옮김|번역|저자|저|엮음|편저|감수)$/,'').trim().toLowerCase()).filter(s=>s&&!/^(?:지음|글|그림|옮김|번역|저자|저|엮음|편저|감수|외|등|-)$/u.test(s)))];
}
export function popularAuthor(candidate,lists,months){
 const names=participantNames(candidate.author);
 if(names.length&&months.length===3){
  const rows=windowRows(lists,months,'national');if(!rows)return unknown();
  const matches=[];let bestQualified=Infinity;
  for(const name of names){
   const works=new Map();let best=Infinity,uncertain=false;
   rows.forEach((list,i)=>list.forEach(r=>{
    const a=candidate.participantAuthorities?.[name]??(names.length===1&&candidate.authorVerified?candidate.authorId:null);
    const rn=participantNames(r.author);
    const b=r.participantAuthorities?.[name]??(rn.length===1&&r.authorVerified?r.authorId:null);
    if(a&&b){if(a!==b)return;}else{if(!rn.includes(name))return;uncertain=true;}
    const key=r.workVerified&&r.workId?r.workId:null;
    if(key){if(!works.has(key))works.set(key,new Set());works.get(key).add(i);}
    best=Math.min(best,r.rank);
   }));
   const repeat=Math.max(0,...[...works.values()].map(x=>x.size));
   if(works.size>=2||repeat>=2||best<=100){bestQualified=Math.min(bestQualified,best);matches.push(name+(uncertain?' [이름 일치·동명이인 가능]':' [전거 일치]')+' (저작 '+works.size+'종, 반복 '+repeat+'개월, 최고 '+best+'위)');}
  }
  if(matches.length)return {...evidence('정보나루 전국 인기대출 · 참여자 이름 일치 대체지표',matches.join('; ')),bestRank:bestQualified};
 }

  if(months.length!==3||!candidate.authorId||candidate.authorVerified!==true||candidate.fieldMatch!==true)return unknown();
  const rows=windowRows(lists,months,'national');
  if(!rows)return unknown();
  const works=new Map();let best=Infinity;
  rows.forEach((list,i)=>list.forEach(r=>{
    if(r.authorId!==candidate.authorId||r.authorVerified!==true||!r.workId||r.workVerified!==true)return;
    if(!works.has(r.workId))works.set(r.workId,new Set());
    works.get(r.workId).add(i);best=Math.min(best,r.rank);
  }));
  const repeat=Math.max(0,...[...works.values()].map(x=>x.size));
  return works.size>=2||repeat>=2||best<=100?{...evidence('정보나루 전국 인기대출',`저작 ${works.size}종, 반복 ${repeat}개월, 최고 ${best}위`),bestRank:best}:unknown();
}
export function persistentTopic(candidate,lists,months,source){
  if(/^(아동|어린이|유아|영유아|초등|초등학생)$/.test(candidate.audienceId??''))return {status:'notMet',source:'지속 인기 분야 적용 기준',detail:'아동자료 평가 제외'};
  if(/^KDC:8\d{2}$/.test(candidate.topicId??''))return {status:'notMet',source:'지속 인기 분야 적용 기준',detail:'문학(KDC 800~899) 평가 제외'};
  if(months.length!==6||!candidate.topicId||!candidate.audienceId||candidate.topicMatch!==true||candidate.audienceMatch!==true)return unknown();
  const rows=windowRows(lists,months,source);
  if(!rows)return unknown();
  const works=new Map(),shares=[];let appearances=0,known=0,unknownCount=0;
  for(const list of rows){
    const unique=new Map(),conflicts=new Set();let unidentified=0;
    for(let r of list){
      const workKey=r.workVerified===true&&r.workId?r.workId:/^\d{13}$/.test(r.isbn??'')?'isbn:'+r.isbn:null;
      if(!workKey){unidentified++;continue;}
      r={...r,workId:workKey};
      
      if(unique.has(r.workId)){
        const prior=unique.get(r.workId);
        if(prior.topicId&&prior.audienceId&&r.topicId&&r.audienceId&&(prior.topicId!==r.topicId||prior.audienceId!==r.audienceId))conflicts.add(r.workId);
        if((!prior.topicId||!prior.audienceId)&&r.topicId&&r.audienceId)unique.set(r.workId,r);
      }else unique.set(r.workId,r);
    }
    for(const id of conflicts)unique.set(id,{});
    if(!unique.size&&!unidentified)return unknown();
    known+=[...unique.values()].filter(r=>r.topicId&&r.audienceId).length;
    unknownCount+=unidentified+[...unique.values()].filter(r=>!r.topicId||!r.audienceId).length;
    const matched=[...unique.values()].filter(r=>r.topicId===candidate.topicId&&r.audienceId===candidate.audienceId);
    if(matched.length)appearances++;
    shares.push(matched.length/(unique.size+unidentified));
    for(const r of matched)works.set(r.workId,(works.get(r.workId)??0)+1);
  }
  shares.sort((a,b)=>a-b);
  const median=(shares[2]+shares[3])/2,total=[...works.values()].reduce((a,b)=>a+b,0);
  const concentration=total?Math.max(...works.values())/total:0;
  const coverage=`식별 ${known}/${known+unknownCount}, 미확인 ${unknownCount}`;
  return appearances>=3&&median>=.01&&works.size>=3&&concentration<=.5?evidence(source,`${candidate.topicId.startsWith('KDC:')?'KDC·ISBN 저작 대체지표 · ':''}등장 ${appearances}개월, 중앙값 ${(median*100).toFixed(2)}%, 저작 ${works.size}종, 집중도 ${(concentration*100).toFixed(2)}%, ${coverage}`):{...unknown(),detail:coverage};
}
