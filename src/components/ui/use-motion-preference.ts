"use client";

import {useSyncExternalStore} from "react";

const preference=()=>window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribe(onChange:()=>void){
  const query=preference();
  query.addEventListener("change",onChange);
  return ()=>query.removeEventListener("change",onChange);
}

// Reflect settings changed while the page is already open, including the results screen.
export function useMotionPreference(){
  return useSyncExternalStore(subscribe,()=>preference().matches,()=>true);
}
