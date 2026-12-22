import {normalizeISBN} from './demand-data-adapter.mjs';
// KDC6 MCST public table page 1, blank captions retained.
const labels=["총류|도서학, 서지학|문헌정보학|백과사전|강연집, 수필집, 연설문집|일반 연속간행물|일반 학회, 단체, 협회, 기관, 연구기관|신문, 저널리즘|일반 전집, 총서|향토자료","철학|형이상학|인식론, 인과론, 인간학|철학의 체계|경학|동양철학, 동양사상|서양철학|논리학|심리학|윤리학, 도덕철학","종교|비교종교|불교|기독교|도교|천도교||힌두교, 브라만교|이슬람교(회교)|기타 제종교","사회과학|통계자료|경제학|사회학, 사회문제|정치학|행정학|법률, 법학|교육학|풍습, 예절, 민속학|국방, 군사학","자연과학|수학|물리학|화학|천문학|지학|광물학|생명과학|식물학|동물학","기술과학|의학|농업, 농학|공학, 공업일반, 토목공학, 환경공학|건축, 건축학|기계공학|전기공학, 통신공학, 전자공학|화학공학|제조업|생활과학","예술||조각, 조형미술|공예|서예|회화, 도화, 디자인|사진예술|음악|공연예술, 매체예술|오락, 스포츠","언어|한국어|중국어|일본어 및 기타 아시아제어|영어|독일어|프랑스어|스페인어 및 포르투갈어|이탈리아어|기타 제어","문학|한국문학|중국문학|일본문학 및 기타 아시아 제문학|영미문학|독일문학|프랑스문학|스페인문학 및 포르투갈문학|이탈리아문학|기타 제문학","역사|아시아|유럽|아프리카|북아메리카|남아메리카|오세아니아, 양극지방||지리|전기"].flatMap(s=>s.split('|'));
export const groupTable=labels.map((label,i)=>({group:String(i).padStart(2,'0')+'0',label}));
export function actualKdcGroup(k){if(typeof k!=='string'||!/^\d{3}(?:\.\d+)?$/.test(k))return null;const g=k.slice(0,2)+'0';return groupTable.some(x=>x.label&&x.group===g)?g:null;}
export function validAddCode(code){return typeof code==='string'&&/^[0145679][0-8]\d{2}0$/.test(code)&&groupTable.some(g=>g.label&&g.group===code.slice(-3));}
export function draftMapping(response){
 const rows=response?.data?.data;if(!Array.isArray(rows))throw Error('category response');
 const matches=[],unmapped=[];
 for(const r of rows){const parts=String(r.categoryFullPath??'').split('>').map(s=>s.trim());
 if(parts[0]!=='국내도서'||parts.length<2||!/^001(?:\d{3})+$/.test(r.categoryId))continue;
 const g=groupTable.filter(x=>x.label&&x.label===parts.at(-1));
 if(g.length===1)matches.push({id:r.categoryId,path:r.categoryFullPath,group:g[0].group,verified:false});
 else unmapped.push({id:r.categoryId,path:r.categoryFullPath});}
 return {categories:[...matches.map(m=>({...m,status:'candidate'})),...unmapped.map(m=>({...m,status:'unmapped'}))],groups:groupTable.map(g=>({...g,candidates:matches.filter(m=>m.group===g.group),status:'unverified'})),unmapped};
}
export function classifySupplement({isbn,categories=[],actualKdc,actualVerified=false,addCodes=[],addCodeVerified=false},mapping){
 const id=normalizeISBN(isbn);if(!id)return {group:null,reason:'invalid ISBN'};
 const ids=[...new Set(categories)],mapped=ids.map(x=>mapping.filter(m=>m.id===x&&m.verified===true&&groupTable.some(g=>g.label&&g.group===m.group)));
 const groups=[...new Set(mapped.flat().map(m=>m.group))];
 if(actualVerified&&actualKdcGroup(actualKdc))return {isbn:id,group:actualKdcGroup(actualKdc),basis:'KDC'};
 if(ids.length>1){const codes=[...new Set(addCodes)];
 if(addCodeVerified&&codes.length===1&&validAddCode(codes[0]))return {isbn:id,group:codes[0].slice(-3),basis:'ISBN 부가기호 대체지표'};
 return {isbn:id,group:null,reason:'복수 분류 부가기호 확인 필요'};}
 if(ids.length===1&&mapped[0].length===1&&groups.length===1)return {isbn:id,group:groups[0],basis:'서점 분류 대체지표'};
 return {isbn:id,group:null,reason:'분류 대응 미확인'};
}
