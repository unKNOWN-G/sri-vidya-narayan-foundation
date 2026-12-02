import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {installOfflineRecovery} from '../offline-recovery.mjs';
function fixture(options={}) {
  const ws=new EventEmitter(),tasks=new Map(),batches=[],acks=[];let id=0,end;
  const socket={ws,sendNode:async n=>{batches.push(n);if(options.failSend)throw Error('offline');},sendMessageAck:async n=>{acks.push(n);},registerSocketEndHandler:fn=>{end=fn;}};
  if(options.nativeStatus)ws.on('CB:status',()=>{});
  const recovery=installOfflineRecovery(socket,{maxRequests:options.maxRequests||3,setTimer:fn=>{tasks.set(++id,fn);return id;},clearTimer:key=>tasks.delete(key)});
  return {ws,batches,acks,recovery,end:()=>end(),tick:async()=>{const current=[...tasks.values()];tasks.clear();for(const fn of current)await fn();}};
}
const preview={tag:'ib',attrs:{},content:[{tag:'offline_preview',attrs:{count:'245'}}]};
test('a backlog larger than one batch is requested until offline completion',async()=>{
  const f=fixture();f.ws.emit('CB:ib,,offline_preview',preview);
  await f.tick();await f.tick();assert.equal(f.batches.length,2);assert.equal(f.recovery.stats.previewPending,245);
  assert.equal(f.batches[0].content[0].attrs.count,'100');
  f.ws.emit('CB:ib,,offline',{});await f.tick();assert.equal(f.batches.length,2);assert.equal(f.recovery.stats.completed,true);
});
test('status protocol packets are acknowledged without reading their content',async()=>{
  const f=fixture(),node={tag:'status',attrs:{id:'test',from:'test@broadcast'},content:undefined};
  f.ws.emit('CB:status',node);await Promise.resolve();assert.deepEqual(f.acks,[node]);assert.equal(f.recovery.stats.statusAcknowledged,1);
  const native=fixture({nativeStatus:true});native.ws.emit('CB:status',node);assert.equal(native.acks.length,0);
});
test('recovery stops at its cap, after send failure, and when the socket closes',async()=>{
  const capped=fixture({maxRequests:2});capped.ws.emit('CB:ib,,offline_preview',preview);
  await capped.tick();await capped.tick();await capped.tick();assert.equal(capped.batches.length,2);assert.equal(capped.recovery.stats.capped,true);capped.ws.emit('CB:ib,,offline_preview',preview);await capped.tick();assert.equal(capped.batches.length,2);
  const failed=fixture({failSend:true});failed.ws.emit('CB:ib,,offline_preview',preview);await failed.tick();await failed.tick();assert.equal(failed.batches.length,1);assert.equal(failed.recovery.stats.sendFailed,true);
  const closed=fixture();closed.ws.emit('CB:ib,,offline_preview',preview);closed.end();await closed.tick();assert.equal(closed.batches.length,0);assert.equal(closed.ws.listenerCount('CB:status'),0);
});
