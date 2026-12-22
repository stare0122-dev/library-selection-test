export function kdcClass(call){
 const m=/^\s*(?:[A-Za-z가-힣]+\s+)?(\d{3})(?=[.\s-]|$)/.exec(String(call??''));
 return m?m[1][0]:null;
}
