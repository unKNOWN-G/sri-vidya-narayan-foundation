(() => {
  'use strict';
  const MAX_TOTAL=96*1024*1024,MAX_IMAGE=8*1024*1024;
  const slug=value=>String(value||'gallery').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'gallery';
  function photoURL(source,base){
    const url=new URL(source,base),root=new URL('.',base);
    if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname+'assets/')||!/^https?:$/.test(url.protocol)||!/^\.(?:jpe?g|png|webp)$/i.test(url.pathname.slice(url.pathname.lastIndexOf('.')))||/%2f|%5c/i.test(url.pathname))throw Error('A photograph is not available for download.');
    return url.href;
  }
  function description(data){return [data.title,data.description,data.location,data.date,data.url].filter(Boolean).join('\n\n');}
  const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
  function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
  // ZIP STORE: JPEG files are already compressed. No external library or upload.
  async function archive(files){
    if(files.length>201)throw Error('Too many files for one download.');
    const local=[],central=[],encode=new TextEncoder();let offset=0,total=0;
    for(const file of files){
      if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(file.name)||file.name==='..')throw Error('Invalid download filename.');
      const bytes=new Uint8Array(await file.arrayBuffer()),name=encode.encode(file.name),crc=crc32(bytes);total+=bytes.length;if(total>MAX_TOTAL+1024*1024)throw Error('This gallery is too large for one download.');
      const head=new Uint8Array(30+name.length),h=new DataView(head.buffer);h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(12,33,true);h.setUint32(14,crc,true);h.setUint32(18,bytes.length,true);h.setUint32(22,bytes.length,true);h.setUint16(26,name.length,true);head.set(name,30);local.push(head,bytes);
      const entry=new Uint8Array(46+name.length),v=new DataView(entry.buffer);v.setUint32(0,0x02014b50,true);v.setUint16(4,20,true);v.setUint16(6,20,true);v.setUint16(8,0x800,true);v.setUint16(14,33,true);v.setUint32(16,crc,true);v.setUint32(20,bytes.length,true);v.setUint32(24,bytes.length,true);v.setUint16(28,name.length,true);v.setUint32(42,offset,true);entry.set(name,46);central.push(entry);offset+=head.length+bytes.length;
    }
    const length=central.reduce((n,b)=>n+b.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,length,true);e.setUint32(16,offset,true);
    return new Blob([...local,...central,end],{type:'application/zip'});
  }
  async function jpeg(photo,number,base,signal){
    const response=await fetch(photoURL(photo.src,base),{signal,credentials:'omit',redirect:'error'});
    if(!response.ok||Number(response.headers.get('content-length'))>MAX_IMAGE)throw Error('A photograph could not be prepared. Please try again.');
    const reader=response.body.getReader(),chunks=[];let size=0;
    try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_IMAGE)throw Error('A photograph is too large to prepare.');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
    const blob=new Blob(chunks,{type:response.headers.get('content-type')?.split(';')[0]||'image/webp'});
    if(!['image/jpeg','image/png','image/webp'].includes(blob.type))throw Error('Unsupported photograph format.');
    const image=await createImageBitmap(blob);let canvas;
    try{
      if(image.width*image.height>40000000)throw Error('A photograph is too large to prepare.');
      const ratio=Math.min(1,2048/Math.max(image.width,image.height));canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
      const output=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));if(!output)throw Error('A photograph could not be prepared.');
      return new File([output],'photo-'+String(number).padStart(3,'0')+'.jpg',{type:'image/jpeg'});
    } finally {image.close();if(canvas){canvas.width=1;canvas.height=1;}}
  }
  let current=null;
  function open(data){
    current?.close();
    const photos=(data.photos||[]).filter(p=>p.type==='photo'),native=typeof navigator.share==='function',dialog=document.createElement('dialog');dialog.className='page-share-dialog';
    // Fixed markup only: page text is assigned below through textContent.
    dialog.innerHTML='<header><h2>Share</h2><button type="button" class="share-close" aria-label="Close sharing">×</button></header><p class="share-title"></p><p class="share-explanation"></p><div class="share-actions"></div><p class="share-status" role="status" aria-live="polite"></p><details><summary>View description</summary><textarea readonly aria-label="Description and link"></textarea></details>';
    dialog.querySelector('.share-title').textContent=data.title||document.title;dialog.querySelector('textarea').value=description(data);
    const explanation=dialog.querySelector('.share-explanation'),actions=dialog.querySelector('.share-actions'),status=dialog.querySelector('.share-status');
    explanation.textContent=photos.length?`${photos.length} photos with this gallery’s description. Share the photos, or send a link to the whole gallery.`:'Share this page’s title, description and link.';
    let files=null,preparing=false,controller=null,opener=document.activeElement,timer=null;
    const button=(label,action,primary=false)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(primary)b.className='share-primary';b.addEventListener('click',action);actions.append(b);return b;};
    function fail(error){if(dialog.open)status.textContent=error.name==='AbortError'?'Sharing cancelled.':error.message||'Sharing did not finish. Try downloading the photos or copying the link.';}
    const shareData={title:data.title||document.title,text:[data.title,data.description,data.location,data.date].filter(Boolean).join('\n\n'),url:data.url};
    if(photos.length){
      const prepare=button(`Prepare all ${photos.length} photos`,async()=>{
        if(preparing||files)return;preparing=true;prepare.disabled=true;controller=new AbortController();timer=setTimeout(()=>controller.abort(),120000);
        try{
          if(photos.length>200)throw Error('This gallery is too large to prepare here. Share its link instead.');
          const result=[];let total=0;
          for(let i=0;i<photos.length;i++){status.textContent=`Preparing photo ${i+1} of ${photos.length}…`;const file=await jpeg(photos[i],i+1,document.baseURI,controller.signal);total+=file.size;if(total>MAX_TOTAL)throw Error('This gallery is too large for this device. Share its link instead.');if(controller.signal.aborted)throw new DOMException('Cancelled','AbortError');result.push(file);}
          files=result;prepare.hidden=true;
          if(native&&navigator.canShare?.({files})){send.hidden=false;status.textContent='Photos ready. Choose an app to share them. Some apps limit attachments or omit the description; use the ZIP or copy the description if needed.';}else status.textContent='Photos ready. Download them together with the description, then attach the download to your message.';
          download.hidden=false;
        }catch(error){fail(error);prepare.disabled=false;}finally{preparing=false;clearTimeout(timer);}
      },true);
      const send=button('Choose app — share photos',()=>{void navigator.share({...shareData,files}).then(()=>{status.textContent='Sharing window opened. Complete sending in your chosen app.';}).catch(fail);},true);send.hidden=true;
      const download=button('Download all photos + description (.zip)',async()=>{
        download.disabled=true;status.textContent='Preparing your download…';
        try{const notes=description(data)+'\n\n'+photos.map((p,i)=>`photo-${String(i+1).padStart(3,'0')}.jpg\n${p.title||''}\n${p.caption||''}`).join('\n\n');const zip=await archive([...files,new File([notes],'description.txt',{type:'text/plain'})]);if(!dialog.open)return;const url=URL.createObjectURL(zip),a=document.createElement('a');a.href=url;a.download=slug(data.title)+'.zip';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status.textContent='Download ready: all photos and description.txt.';}catch(error){fail(error);}finally{download.disabled=false;}
      });download.hidden=true;
    }
    if(native)button('Choose app — share page link',()=>{void navigator.share(shareData).then(()=>{status.textContent='Sharing window opened. Complete sending in your chosen app.';}).catch(fail);},!photos.length);
    const whatsapp=document.createElement('a');whatsapp.textContent='WhatsApp — gallery link';whatsapp.href='https://wa.me/?text='+encodeURIComponent(description(data));whatsapp.target='_blank';whatsapp.rel='noopener noreferrer';actions.append(whatsapp);
    if(!photos.length)whatsapp.textContent='WhatsApp — page link';
    const email=document.createElement('a');email.textContent='Email — description & link';email.href='mailto:?subject='+encodeURIComponent(data.title||document.title)+'&body='+encodeURIComponent(description(data));actions.append(email);
    button('Copy description & link',async()=>{try{await navigator.clipboard.writeText(description(data));status.textContent='Description and link copied.';}catch{const text=dialog.querySelector('textarea');text.closest('details').open=true;text.focus();text.select();status.textContent='Select and copy the description below.';}});
    dialog.querySelector('.share-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
    dialog.addEventListener('close',()=>{controller?.abort();clearTimeout(timer);files=null;dialog.remove();if(current===dialog)current=null;if(opener?.isConnected&&opener.getClientRects().length)opener.focus({preventScroll:true});else document.querySelector('.page-share-button')?.focus({preventScroll:true});},{once:true});
    dialog.addEventListener('keydown',event=>event.stopPropagation());
    document.body.append(dialog);current=dialog;dialog.showModal();
  }
  globalThis.foundationShare={open,archive,crc32,photoURL,description,slug};
})();
