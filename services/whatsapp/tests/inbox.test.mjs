import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {BufferJSON} from '@whiskeysockets/baileys';
import {openInbox} from '../inbox.mjs';
const options={serialize:m=>JSON.stringify(m,BufferJSON.replacer),deserialize:s=>JSON.parse(s,BufferJSON.reviver)};
test('queued messages survive restart with buffers, order and private permissions',async t=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'wa-inbox-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const inbox=await openInbox(dir,options),a=await inbox.put('a'.repeat(64),{number:1,key:Buffer.from('private')}),b=await inbox.put('b'.repeat(64),{number:2});
 const restarted=await openInbox(dir,options),pending=await restarted.pending();
 assert.deepEqual(pending.map(p=>p.message.number),[1,2]);assert.deepEqual(pending[0].message.key,Buffer.from('private'));
 assert.equal((await fs.stat(path.join(dir,a))).mode&0o777,0o600);
 assert.equal((await fs.stat(dir)).mode&0o777,0o700);
 await restarted.ack(a);assert.deepEqual((await restarted.pending()).map(p=>p.filename),[b]);
 await assert.rejects(restarted.ack('../outside.json'),/Invalid/);
});
