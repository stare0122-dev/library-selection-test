// Integer won, approved class shares in basis points. No candidate ranking or eligibility inference.
function money(n){if(!Number.isSafeInteger(n)||n<0)throw Error('invalid won amount');return BigInt(n);}
function allocate(total,weights){
 const sum=weights.reduce((a,b)=>a+b,0n);
 if(sum===0n){if(total!==0n)throw Error('no allocation basis');return weights.map(()=>0n);}
 const out=weights.map(w=>total*w/sum);
 const order=weights.map((w,i)=>({i,r:total*w%sum})).sort((a,b)=>a.r===b.r?a.i-b.i:a.r>b.r?-1:1);
 let left=total-out.reduce((a,b)=>a+b,0n);
 for(const {i} of order){if(left===0n)break;out[i]++;left--;}
 return out;
}
export function purchaseBudget({total,shares,priorityShare,prioritySpent}){
 const t=money(total);
 if(!Array.isArray(shares)||shares.length!==10||shares.some(x=>!Number.isInteger(x)||x<0||x>10000)||shares.reduce((a,b)=>a+b,0)!==10000)throw Error('invalid class shares');
 if(!Number.isInteger(priorityShare)||priorityShare<0||priorityShare>10000)throw Error('invalid priority share');
 if(!Array.isArray(prioritySpent)||prioritySpent.length!==10)throw Error('invalid priority spending');
 const spent=prioritySpent.map(money),used=spent.reduce((a,b)=>a+b,0n),cap=t*BigInt(priorityShare)/10000n;
 if(used>cap)throw Error('priority cap exceeded');
 const targets=allocate(t,shares.map(BigInt));
 const residual=targets.map((v,i)=>v>spent[i]?v-spent[i]:0n);
 const remaining=t-used;
 const general=allocate(remaining,residual);
 return {total,priorityCap:Number(cap),priorityUsed:Number(used),priorityUnused:Number(cap-used),generalTotal:Number(remaining),targets:targets.map(Number),general:general.map(Number),prioritySpent:spent.map(Number)};
}
