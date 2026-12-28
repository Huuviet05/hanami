import {createInterface} from "node:readline";

// Keep distinct PostgreSQL sessions open in the isolated Docker instance.
// Spawning docker.exe for each pick would measure Windows startup cost.
export function livePool(db,size=10){
  const workers=Array.from({length:size},()=>{
    const process=db.session();
    const work=[];
    const lines=createInterface({input:process.stdout,crlfDelay:Infinity});
    lines.on("line",line=>work.shift()?.resolve(line));
    lines.on("close",()=>{
      for(const job of work)job.reject(new Error("Database worker stopped"));
    });
    return {process,work};
  });
  return {
    query(sql){
      const worker=workers.reduce((a,b)=>a.work.length<=b.work.length?a:b);
      return new Promise((resolve,reject)=>{
        if(!worker.process.stdin.writable)return reject(new Error("Lost database connection"));
        worker.work.push({resolve,reject});
        worker.process.stdin.write(sql+"\n");
      });
    },
    async end(){
      await Promise.all(workers.map(({process})=>{process.stdin.end();return process.done;}));
    },
  };
}
