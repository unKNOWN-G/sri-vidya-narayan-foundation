import fs from 'node:fs/promises';
import path from 'node:path';

// Authorized messages wait on disk before their media download begins.
export async function openInbox(directory,{serialize=JSON.stringify,deserialize=JSON.parse}={}) {
  await fs.mkdir(directory,{recursive:true,mode:0o700});await fs.chmod(directory,0o700);
  let sequence=0;
  const valid=/^\d{13}-\d{6}-[a-f0-9]{64}\.json$/;
  return {
    async put(id,message){
      if(!/^[a-f0-9]{64}$/.test(id))throw new Error('Invalid private inbox identifier.');
      const filename=Date.now()+'-'+String(sequence++).padStart(6,'0')+'-'+id+'.json';
      const data=serialize(message);
      if(Buffer.byteLength(data)>2*1024*1024)throw new Error('Incoming message is too large.');
      const file=path.join(directory,filename);
      await fs.writeFile(file+'.tmp',data,{mode:0o600,flag:'wx'});await fs.rename(file+'.tmp',file);
      return filename;
    },
    async pending(){
      const names=(await fs.readdir(directory)).filter(n=>valid.test(n)).sort(),result=[];
      for(const filename of names){
        const file=path.join(directory,filename),stat=await fs.lstat(file);
        if(!stat.isFile()||stat.isSymbolicLink()||stat.size>2*1024*1024)throw new Error('Private inbox file needs attention.');
        result.push({filename,message:deserialize(await fs.readFile(file,'utf8'))});
      }
      return result;
    },
    async ack(filename){if(!valid.test(filename))throw new Error('Invalid private inbox path.');await fs.unlink(path.join(directory,filename));},
  };
}
