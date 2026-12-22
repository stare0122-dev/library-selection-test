import {groupTable,actualKdcGroup,validAddCode} from './bookstore-kdc.mjs';
export const subjectKey=t=>typeof t==='string'?t.normalize('NFKC').replace(/\[[^\]]*\]/g,'').replace(/\s+/g,'').trim():'';
export function collectSubjects(raw,b,mapping=[]){
 const out=[];
 const add=(term,source,proxy=false)=>{if(subjectKey(term)&&typeof source==='string'&&source.trim())out.push({term,source,proxy});};
 const group=(g,source,proxy)=>{const label=groupTable.find(x=>x.group===g)?.label;if(label)for(const term of label.split(','))add(term.trim(),source,proxy);};
 if(raw&&!raw.conflict){group(actualKdcGroup(raw.actualKdc),raw.source,false);if(validAddCode(raw.addCode))group(raw.addCode.slice(-3),raw.source+' 부가기호',true);}
 if(b.actualKdcVerified===true)group(actualKdcGroup(b.actualKdc),b.source,false);
 if(b.addCodeVerified===true)for(const code of b.addCodes??[])if(validAddCode(code))group(code.slice(-3),b.source+' 부가기호',true);
 for(const id of b.categories??[])for(const m of mapping)if(m.id===id&&m.verified===true)group(m.group,m.source??b.source,true);
 return [...new Map(out.map(o=>[JSON.stringify(o),o])).values()];
}
