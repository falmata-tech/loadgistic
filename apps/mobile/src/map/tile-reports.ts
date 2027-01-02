// Native raster failures need not trigger onDidFailLoadingMap. Keep tile
// transport errors separate from failed shipment data or an invalid map style.
type LogEntry={level:string;message:string};

export function tileReports(){
  const listeners=new Set<()=>void>();
  return {
    listen(listener:()=>void){
      listeners.add(listener);
      return ()=>{listeners.delete(listener);};
    },
    handle({level,message}:LogEntry){
      if(!listeners.size||level!=='error'||
        !/Failed to load tile .+ for source osm: (?:Unable to resolve host|Failed to connect|Network is unreachable|timeout|SocketTimeoutException)/i.test(message))return false;
      for(const notify of listeners)notify();
      return true;
    }
  };
}
