// Compatibility guard for Baileys' single offline_batch request and missing status ACK.
// Only protocol acknowledgements are sent; no story content is read or downloaded.
export function installOfflineRecovery(socket,{idleMs=5000,maxRequests=50,setTimer=setTimeout,clearTimer=clearTimeout}={}) {
  const stats={previewPending:null,requests:0,statusAcknowledged:0,statusAckFailures:0,completed:false,capped:false,sendFailed:false};
  let active=false,timer=null,disposed=false;
  const cancel=()=>{if(timer!==null)clearTimer(timer);timer=null;};
  const schedule=()=>{cancel();if(active&&!disposed)timer=setTimer(request,idleMs);};
  async function request(){
    timer=null;
    if(!active||disposed)return;
    if(stats.requests>=maxRequests){stats.capped=true;active=false;return;}
    stats.requests++;
    try {await socket.sendNode({tag:'ib',attrs:{},content:[{tag:'offline_batch',attrs:{count:'100'}}]});}
    catch {stats.sendFailed=true;active=false;return;}
    schedule();
  }
  const preview=node=>{
    if(disposed||stats.capped)return;
    const child=Array.isArray(node.content)?node.content.find(n=>n.tag==='offline_preview'):null;
    const count=child?.attrs?.count;
    stats.previewPending=/^\d{1,8}$/.test(count||'')?Number(count):null;
    stats.completed=false;stats.capped=false;stats.sendFailed=false;active=true;schedule();
  };
  const complete=()=>{stats.completed=true;active=false;cancel();};
  const activity=()=>{if(active)schedule();};
  const status=node=>{
    activity();
    // sendMessageAck builds class="status" from node.tag. This is not a read receipt.
    void socket.sendMessageAck(node).then(()=>{stats.statusAcknowledged++;}).catch(()=>{stats.statusAckFailures++;});
  };
  const bindings=[['CB:ib,,offline_preview',preview],['CB:ib,,offline',complete],['CB:message',activity],['CB:receipt',activity],['CB:notification',activity]];
  if(socket.ws.listenerCount('CB:status')===0)bindings.push(['CB:status',status]);
  for(const [event,handler] of bindings)socket.ws.on(event,handler);
  const stop=()=>{disposed=true;active=false;cancel();for(const [event,handler] of bindings)socket.ws.off(event,handler);};
  socket.registerSocketEndHandler(stop);
  return {stats,stop};
}
