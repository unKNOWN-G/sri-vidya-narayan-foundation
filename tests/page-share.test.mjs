import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
await import('../src/page-share.js');
const {archive,crc32,photoURL,description,slug}=globalThis.foundationShare;
test('photo downloads stay within public assets on the same site',()=>{
 const base='https://example.com/foundation/index.html#/event/test';
 assert.equal(photoURL('assets/occasion/photo.webp',base),'https://example.com/foundation/assets/occasion/photo.webp');
 for(const src of ['https://other.test/assets/a.jpg','../private/a.jpg','assets/../../private/a.jpg','data:image/png;base64,a','assets/a.svg','assets/%2fprivate.jpg'])assert.throws(()=>photoURL(src,base));
});
test('description includes the full public context and stable gallery link',()=>{
 assert.equal(description({title:'Occasion',description:'Two\nparagraphs',location:'Place',date:'4 December 2026',url:'https://example.com/visit/event/a.html'}),'Occasion\n\nTwo\nparagraphs\n\nPlace\n\n4 December 2026\n\nhttps://example.com/visit/event/a.html');
 assert.match(slug('../../A public occasion'),/^[a-z0-9-]+$/);
 assert.equal(crc32(new TextEncoder().encode('123456789')),0xcbf43926);
});
test('download ZIP opens independently and preserves each file and Unicode description',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'page-share-'));
 try{
  const zip=await archive([new File([new Uint8Array([255,216,255,217])],'photo-001.jpg'),new File(['Swamiji — తెలుగు\nFull description'],'description.txt')]);
  await writeFile(path.join(dir,'gallery.zip'),Buffer.from(await zip.arrayBuffer()));
  execFileSync('python3',['-c',"import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.namelist()==['photo-001.jpg','description.txt'];assert z.read('photo-001.jpg')==bytes([255,216,255,217]);assert z.read('description.txt').decode()=='Swamiji — తెలుగు\\nFull description';assert z.testzip() is None",path.join(dir,'gallery.zip')]);
  await assert.rejects(archive([new File(['bad'],'../outside.txt')]),/Invalid/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
