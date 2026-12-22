// Within each KDC main class, reference proportions only; never hard quotas.
export function classMix({supply,loans,supplyShare}){
 if(!Number.isInteger(supplyShare)||supplyShare<0||supplyShare>100)throw Error('invalid supply share');
 const read=(x)=>{if(x?.verified!==true||typeof x.source!=='string'||!x.source.trim()||typeof x.period!=='string'||!x.period.trim()||!Array.isArray(x.counts)||x.counts.length!==100||x.counts.some(n=>!Number.isSafeInteger(n)||n<0))return null;return x.counts;};
 const a=read(supply),b=read(loans);
 return Array.from({length:10},(_,k)=>{
 const aa=a?.slice(k*10,k*10+10),bb=b?.slice(k*10,k*10+10),sa=aa?.reduce((s,n)=>s+n,0),sb=bb?.reduce((s,n)=>s+n,0);
 const available=(supplyShare===0||sa>0)&&(supplyShare===100||sb>0);
 return {kdcClass:k,status:available?'available':'unknown',groups:Array.from({length:10},(_,i)=>({kdc:String(k*100+i*10).padStart(3,'0'),supplyCount:aa?.[i]??null,loanCount:bb?.[i]??null,share:available?((supplyShare===0?0:aa[i]/sa*supplyShare)+(supplyShare===100?0:bb[i]/sb*(100-supplyShare)))/100:null}))};
 });
}
