type Key=Pick<KeyboardEvent,"key"|"altKey"|"ctrlKey"|"metaKey"|"shiftKey"|"isComposing"|"repeat"|"defaultPrevented"|"keyCode">;
export function answerKey(e:Key,count:number){
  if(e.isComposing||e.keyCode===229||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return -1;
  const key=e.key.toUpperCase();
  const index=/^[1-4]$/.test(key)?Number(key)-1:/^[A-D]$/.test(key)?key.charCodeAt(0)-65:-1;
  return index<count?index:-1;
}
