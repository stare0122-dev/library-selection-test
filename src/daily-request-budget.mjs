// Pure reservation calculation. Caller must serialize and persist reservations before use.
export function reserveDailyBudget({day,confirmed,apiUsed,htmlUsed},kind,requested,expectedDay){
 if(confirmed!==true||day!==expectedDay||!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error('unconfirmed daily usage');
 if(!Number.isInteger(apiUsed)||apiUsed<0||apiUsed>1200||!Number.isInteger(htmlUsed)||htmlUsed<0||htmlUsed>50)throw Error('invalid daily usage');
 const limits={api:[600,1200,'apiUsed'],html:[25,50,'htmlUsed']};
 if(!Object.hasOwn(limits,kind))throw Error('invalid kind');
 const [task,daily,field]=limits[kind];
 if(!Number.isInteger(requested)||requested<1||requested>task||requested>daily-(field==='apiUsed'?apiUsed:htmlUsed))throw Error('budget exceeded');
 return {day,confirmed:true,apiUsed,htmlUsed,[field]:(field==='apiUsed'?apiUsed:htmlUsed)+requested};
}
