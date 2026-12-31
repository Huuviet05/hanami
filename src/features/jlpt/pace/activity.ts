// Monotonic, foreground-only deltas. No browsing events leave the device.
export function activityClock(size:number,now=()=>performance.now()) {
  const totals=Array<number>(size).fill(0);
  let index=-1,visible=false,audioReady=true,last=now(),until=last;
  function collect() {
    const time=now();
    if(index>=0 && index<size && visible && audioReady)
      totals[index]+=Math.max(0,Math.min(time,until)-last);
    last=time;
  }
  function touch(){collect();until=last+90000;}
  return {
    touch,
    select(i:number){
      collect();index=i;
      if(i>=0) until=last+90000;
    },
    visibility(value:boolean){touch();visible=value;},
    audio(value:boolean){touch();audioReady=value;},
    snapshot(){
      collect();
      return totals.map(t=>Math.min(7200000,Math.floor(t)));
    },
    acknowledge(values:number[]){
      collect();
      for(let i=0;i<size;i++) totals[i]=Math.max(0,totals[i]-values[i]);
    },
    reset(){touch();totals.fill(0);},
  };
}
