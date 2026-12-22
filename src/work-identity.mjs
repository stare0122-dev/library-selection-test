// Conservative candidate discovery, never automatic cross-ISBN confirmation.
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const compact=s=>norm(s).replace(/\s+/g,'');
const cover=/\s*\((?:벚꽃|단풍)\s*에디션\)\s*$/u;
const risk=/개정|증보|합본|세트|전집|만화|각색|번역|큰글자|큰글씨|[0-9]+\s*[-~]\s*[0-9]+/u;
export function compareWork(a,b){
 const valid=s=>/^97[89]\d{10}$/.test(s)&&[...s].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10===0;
 const ai=String(a.isbn??''),bi=String(b.isbn??'');
 const title=x=>compact(norm(x.title).replace(cover,''));
 if(!valid(ai)||!valid(bi)||!title(a)||!title(b))return {status:'unknown',reason:'missing identity'};
 const large=x=>/큰글자|큰글씨|대활자|큰\s*글자|large\s*print/i.test([x.title,x.edition,x.format].join(' '));
 if(large(a)!==large(b))return {status:'separate',reason:'large print demand separated'};
 if(title(a)!==title(b))return {status:'separate',reason:'title or volume differs'};
 if(!compact(a.author)||!compact(b.author)||compact(a.author)!==compact(b.author))return {status:'unknown',reason:'author missing or differs'};
 if(compact(a.volume)!==compact(b.volume))return {status:'separate',reason:'volume differs'};
 if(ai===bi)return {status:'sameISBN',reason:'ISBN and title/author agree'};
 if(risk.test([a.title,b.title,a.edition,b.edition,a.volume,b.volume].join(' ')))return {status:'review',reason:'edition or multi-volume risk'};
 if(!compact(a.publisher)||compact(a.publisher)!==compact(b.publisher))return {status:'review',reason:'publisher missing or differs'};
 return {status:'candidate',reason:'title author publisher agree; independent work evidence required'};
}
