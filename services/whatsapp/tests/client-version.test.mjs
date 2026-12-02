import test from 'node:test';
import assert from 'node:assert/strict';
import {selectClientVersion} from '../client-version.mjs';
const old=[2,3000,1043857760],current=[2,3000,1056889660];
test('a current WhatsApp revision replaces the stale bundled revision',async()=>{
  assert.deepEqual(await selectClientVersion({fetchVersion:async()=>({isLatest:true,version:current}),bundledVersion:old}),{version:current,source:'whatsapp-web'});
});
test('an endpoint outage uses the last successfully connected version',async()=>{
  const selected=await selectClientVersion({fetchVersion:async()=>{throw new Error('offline');},cachedVersion:current,bundledVersion:old});
  assert.deepEqual(selected,{version:current,source:'last-connected'});
});
test('a silent library fallback is not mistaken for a current live result',async()=>{
  const selected=await selectClientVersion({fetchVersion:async()=>({isLatest:false,version:old}),cachedVersion:current,bundledVersion:old});
  assert.deepEqual(selected,{version:current,source:'last-connected'});
});
test('rejected revisions are not alternated indefinitely on subsequent attempts',async()=>{
  await assert.rejects(()=>selectClientVersion({fetchVersion:async()=>({isLatest:true,version:current}),cachedVersion:current,bundledVersion:old,rejectedVersions:[old,current]}),/current WhatsApp client version/);
});
test('invalid metadata cannot become a socket configuration',async()=>{
  for(const version of [null,[2,3000],['2',3000,5],[2,3000,Infinity],[2,3000,-1]]) {
    const selected=await selectClientVersion({fetchVersion:async()=>({isLatest:true,version}),bundledVersion:old});
    assert.deepEqual(selected,{version:old,source:'bundled'});
  }
});
