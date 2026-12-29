export function localDay(now=Date.now()){
 const date=new Date(now);
 return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
}
