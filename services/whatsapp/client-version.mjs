// Resolve public protocol metadata only. Never reset or replace account credentials.
export const validClientVersion=value=>Array.isArray(value)&&value.length===3&&value.every(n=>Number.isSafeInteger(n)&&n>0);
const sameVersion=(a,b)=>validClientVersion(a)&&validClientVersion(b)&&a.every((n,i)=>n===b[i]);
export async function selectClientVersion({fetchVersion,cachedVersion,bundledVersion,rejectedVersions=[]}) {
  let live;
  try { live=await fetchVersion(); } catch {}
  const choices=[...(live?.isLatest?[{version:live.version,source:'whatsapp-web'}]:[]),{version:cachedVersion,source:'last-connected'},{version:bundledVersion,source:'bundled'}];
  const selected=choices.find(({version})=>validClientVersion(version)&&!rejectedVersions.some(rejected=>sameVersion(version,rejected)));
  if(!selected)throw new Error('A current WhatsApp client version is unavailable. Retrying shortly.');
  return selected;
}
