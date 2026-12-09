import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {Readable,PassThrough} from 'node:stream';
import {saveIncomingMedia} from '../media-download.mjs';

async function fixture(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'wa-download-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));return {dir,destination:path.join(dir,'original.bin')};}
test('saves complete media privately without temporary files',async t=>{
  const {dir,destination}=await fixture(t);
  await saveIncomingMedia({openStream:()=>Readable.from([Buffer.from('saved')]),destination,maxBytes:10});
  assert.equal(await fs.readFile(destination,'utf8'),'saved');
  assert.equal((await fs.stat(destination)).mode&0o777,0o600);
  assert.deepEqual(await fs.readdir(dir),['original.bin']);
});
test('times out acquiring media and closes a late stream',async t=>{
  const {dir,destination}=await fixture(t);let resolve;
  await assert.rejects(saveIncomingMedia({openStream:()=>new Promise(r=>resolve=r),destination,maxBytes:10,timeoutMs:25}),{code:'MEDIA_TIMEOUT'});
  const late=new PassThrough();resolve(late);await new Promise(r=>setImmediate(r));assert.equal(late.destroyed,true);
  assert.deepEqual(await fs.readdir(dir),[]);
});
test('times out a stalled body, cleans partial data, then permits the next download',async t=>{
  const {dir,destination}=await fixture(t);const stalled=new PassThrough();stalled.write('part');
  await assert.rejects(saveIncomingMedia({openStream:()=>stalled,destination,maxBytes:10,timeoutMs:50}),{code:'MEDIA_TIMEOUT'});
  assert.equal(stalled.destroyed,true);assert.deepEqual(await fs.readdir(dir),[]);
  await saveIncomingMedia({openStream:()=>Readable.from([Buffer.from('next')]),destination,maxBytes:10});
  assert.equal(await fs.readFile(destination,'utf8'),'next');
});
test('refuses oversized media and removes the partial file',async t=>{
  const {dir,destination}=await fixture(t);
  await assert.rejects(saveIncomingMedia({openStream:()=>Readable.from([Buffer.alloc(11)]),destination,maxBytes:10}),/too large/);
  assert.deepEqual(await fs.readdir(dir),[]);
});
