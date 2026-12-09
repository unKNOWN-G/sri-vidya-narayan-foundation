import fs from 'node:fs/promises';
import {createWriteStream} from 'node:fs';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';

// Bound both stream acquisition (including reupload) and a stalled body.
export async function saveIncomingMedia({openStream,destination,maxBytes,timeoutMs=120000}) {
  const controller=new AbortController();
  const expired=Object.assign(new Error('This file download timed out. Send the file again; your saved items are safe.'),{code:'MEDIA_TIMEOUT'});
  let timer,stream,temp;
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort(expired);reject(expired);},timeoutMs);});
  try {
    const opening=Promise.resolve().then(()=>openStream(controller.signal)).then(value=>{
      if(controller.signal.aborted){value.destroy();throw expired;}
      stream=value;return value;
    });
    await Promise.race([opening,deadline]);
    // Unique temporary files avoid collisions with incomplete pre-restart downloads.
    const {randomUUID}=await import('node:crypto');
    temp=destination+'.'+randomUUID()+'.tmp';
    let size=0;
    const limit=new Transform({transform(chunk,encoding,callback){
      size+=chunk.length;
      callback(size>maxBytes?new Error('This file is too large. Use a YouTube link for long recordings.'):null,chunk);
    }});
    await pipeline(stream,limit,createWriteStream(temp,{flags:'wx',mode:0o600}),{signal:controller.signal});
    if(controller.signal.aborted)throw expired;
    await fs.rename(temp,destination);
  } catch(error) {
    stream?.destroy();
    if(temp)await fs.unlink(temp).catch(()=>{});
    throw controller.signal.aborted?expired:error;
  } finally {clearTimeout(timer);}
}
