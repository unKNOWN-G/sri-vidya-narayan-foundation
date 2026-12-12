(() => {
  'use strict';
  const header = document.querySelector('.masthead,.reader-header,.experience-header');
  if (!header) return;
  const main = header.classList.contains('masthead');
  header.classList.add('site-shell');
  const brand = header.querySelector('.brand,.reader-brand,.experience-brand');
  brand?.classList.add('shell-brand');
  const back = header.querySelector('#back-view,.back-books,.experience-back');
  back?.classList.add('shell-back');
  if(back?.classList.contains('back-books')) {back.textContent='← Books';back.setAttribute('aria-label','Back to books');}
  const home = header.querySelector('.start-link,.reader-home,.experience-home');
  home?.classList.add('shell-home');
  let actions = main ? header.querySelector('.wayfinding') : null;
  if (!actions) {
    actions = document.createElement('div');
    home.replaceWith(actions); actions.append(home);
  }
  actions.classList.add('shell-actions');
  let toggle = header.querySelector('.mobile-menu');
  if (!toggle) { toggle = document.createElement('button'); toggle.type='button'; actions.append(toggle); }
  toggle.classList.add('shell-toggle'); toggle.setAttribute('aria-label','More options');
  toggle.setAttribute('aria-expanded','false'); toggle.setAttribute('aria-controls','shell-navigation');
  toggle.innerHTML=(main?'<span class="shell-menu-label">Menu</span>':'')+'<span aria-hidden="true">'+(main?'☰':'⋯')+'</span>';
  let nav = header.querySelector('nav');
  if (!nav) {
    nav=document.createElement('nav'); nav.setAttribute('aria-label','Site navigation'); header.append(nav);
    nav.innerHTML='<a href="index.html">Home</a><a href="index.html#/learn">Teachings</a><a href="index.html#/foundation/connect">Contact the foundation</a><a href="index.html#/about">About this tribute</a><button type="button" class="shell-share">Copy a link to this page</button>';
    if(document.querySelector('#edition-dialog')) nav.insertAdjacentHTML('beforeend','<button id="about-edition" type="button">About this edition</button>');
  }
  nav.id='shell-navigation'; nav.classList.add('shell-menu');
  function closeMenu(restoreFocus=false) {
    nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false');
    if(restoreFocus) toggle.focus({preventScroll:true});
  }
  toggle.addEventListener('click',()=>{
    const open=nav.classList.toggle('open'); toggle.setAttribute('aria-expanded',String(open));
  });
  document.addEventListener('pointerdown',event=>{if(!header.contains(event.target))closeMenu();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&nav.classList.contains('open')){closeMenu(true);event.preventDefault();event.stopImmediatePropagation();}},true);
  header.addEventListener('focusout',event=>{if(event.relatedTarget&&!header.contains(event.relatedTarget))closeMenu();});
  nav.addEventListener('click',event=>{if(event.target.closest('a,#about-edition'))closeMenu();});
  document.querySelector('#edition-dialog')?.addEventListener('close',()=>toggle.focus({preventScroll:true}));
  function sharePage() {
    closeMenu();
    if(window.foundationPageShare){window.foundationPageShare();return;}
    window.foundationShare.open({title:document.querySelector('main h1,.reader-header h1,.experience-header h1')?.textContent.trim()||document.title,description:document.querySelector('meta[name="description"]')?.content||'',url:location.href,photos:[]});
  }
  const share=document.createElement('button');share.type='button';share.className='page-share-button';share.setAttribute('aria-label','Share this page');share.title='Share this page';
  share.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/></svg>';
  actions.insertBefore(share,toggle);share.addEventListener('click',sharePage);
  const menuShare=nav.querySelector('.shell-share');if(menuShare){menuShare.textContent='Share this page';menuShare.addEventListener('click',sharePage);}
  window.foundationShell={closeMenu};
})();
