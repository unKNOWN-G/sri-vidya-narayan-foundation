(() => {
  'use strict';
  // Treat every model response as untrusted. Keep only text-formatting elements.
  function markdown(text) {
    const template = document.createElement('template');
    template.innerHTML = marked.parse(String(text), {gfm:true, breaks:true});
    const allowed = new Set('P BR STRONG EM UL OL LI BLOCKQUOTE H1 H2 H3 H4 H5 H6 PRE CODE HR A TABLE THEAD TBODY TR TH TD DEL'.split(' '));
    const forbidden = new Set('SCRIPT STYLE IFRAME OBJECT EMBED SVG MATH FORM INPUT BUTTON TEXTAREA IMG VIDEO AUDIO TEMPLATE'.split(' '));
    function clean(parent) {
      for (const node of [...parent.childNodes]) {
        if (node.nodeType === Node.COMMENT_NODE) { node.remove(); continue; }
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (forbidden.has(node.tagName)) { node.remove(); continue; }
        clean(node);
        if (!allowed.has(node.tagName)) { node.replaceWith(...node.childNodes); continue; }
        const href = node.getAttribute('href');
        for (const attr of [...node.attributes]) node.removeAttribute(attr.name);
        if (node.tagName === 'A' && href && /^https?:\/\//i.test(href)) {
          node.href = href; node.target = '_blank'; node.rel = 'noopener noreferrer';
        }
      }
    }
    clean(template.content);
    return template.content;
  }
  window.renderSpiritualMarkdown = markdown;
  const form = document.querySelector('#chat-form'); if (!form) return;
  const input = document.querySelector('#question'), send = document.querySelector('#send'), messages = document.querySelector('#messages'), notice = document.querySelector('#notice');
  const config = ['127.0.0.1', 'localhost'].includes(location.hostname) ? {apiBase:'',deployed:false} : (window.SWAMIJI_CONFIG || {});
  const base = (config.apiBase || '').replace(/\/$/, '');
  let history = [], busy = false, controller, generation = 0;
  const welcomeTemplate = document.querySelector('#welcome').cloneNode(true);
  function showNotice(text) { notice.textContent = text; notice.hidden = !text; }
  function scroll() { messages.scrollTop = messages.scrollHeight; }
  function message(role, text) {
    const article = document.createElement('article'); article.className = `message ${role}`;
    const label = document.createElement('div'); label.className = 'author'; label.textContent = role === 'user' ? 'YOU' : '✧  A REFLECTION FROM THE TEACHINGS';
    const body = document.createElement('div'); body.className = 'message-body';
    if (role === 'user') body.textContent = text; else body.append(markdown(text));
    article.append(label, body); messages.append(article); scroll(); return article;
  }
  function sources(article, list) {
    if (!list?.length) return;
    const panel = document.createElement('details'); panel.className = 'sources';
    const summary = document.createElement('summary'); summary.textContent = `Explore the book passages · ${list.length}`; panel.append(summary);
    for (const source of list) {
      const detail = document.createElement('details'), title = document.createElement('summary'), quote = document.createElement('blockquote');
      title.textContent = `[${source.id}] ${source.title || 'Bhaja Govindam'}${source.page ? ` · page ${source.page}` : ''}`;
      quote.textContent = source.excerpt; detail.append(title, quote); panel.append(detail);
    }
    article.append(panel);
  }
  async function ask(question, retry = false) {
    if (busy || !question.trim()) return;
    question = question.trim().slice(0, 2000);
    if (config.deployed && !base) { showNotice('Conversations are not available yet. Please return soon.'); input.value = question; input.focus(); return; }
    busy = true; send.disabled = true; showNotice(''); document.querySelector('#welcome')?.remove();
    const myGeneration = generation;
    if (!retry) message('user', question);
    input.value = ''; input.style.height = '';
    const pending = document.createElement('div'); pending.className = 'pending'; pending.innerHTML = '<span>Finding a reflection in Bhaja Govindam…</span>'; messages.append(pending); scroll();
    controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 95000);
    try {
      const response = await fetch(`${base}/api/chat`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({question, history:history.slice(-6)}), signal:controller.signal });
      let data; try { data = await response.json(); } catch { throw new Error('The chat service could not be reached. Please try again shortly.'); }
      if (!response.ok) throw new Error(data.error || 'The reflection could not be completed. Please try again.');
      if (myGeneration !== generation) return;
      if (typeof data.answer !== 'string' || !data.answer.trim()) throw new Error('No reflection was returned. Please try again.');
      pending.remove(); const article = message('assistant', data.answer); sources(article, data.sources);
      const tools = document.createElement('div'); tools.className = 'answer-tools'; const copy = document.createElement('button'); copy.type = 'button'; copy.textContent = 'Copy reflection';
      copy.addEventListener('click', async () => {try {await navigator.clipboard.writeText(data.answer);copy.textContent='Copied';setTimeout(()=>copy.textContent='Copy reflection',2000);}catch{showNotice('Your browser could not copy this reflection. You can select and copy the text.');}});
      tools.append(copy); article.append(tools);
      history.push({role:'user',text:question},{role:'assistant',text:data.answer}); history=history.slice(-6); scroll();
    } catch (error) {
      if (myGeneration !== generation) return;
      pending.remove(); showNotice(error.name === 'AbortError' ? 'This is taking a little longer. Please try again.' : error.message);
      const retryButton = document.createElement('button'); retryButton.type='button'; retryButton.className='retry'; retryButton.textContent='Try this question again';
      retryButton.addEventListener('click', () => {retryButton.remove();ask(question,true);}); notice.append(document.createElement('br'),retryButton);
    } finally { clearTimeout(timer); if (myGeneration === generation) {busy=false;send.disabled=false;input.focus();} }
  }
  form.addEventListener('submit', event => {event.preventDefault();ask(input.value);});
  input.addEventListener('keydown', event => {if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}});
  input.addEventListener('input', () => {input.style.height='auto';input.style.height=Math.min(input.scrollHeight,140)+'px';});
  messages.addEventListener('click',event=>{const button=event.target.closest('[data-question]');if(button)ask(button.dataset.question);});
  document.querySelector('#new-chat').addEventListener('click',()=>{generation++;controller?.abort();history=[];busy=false;send.disabled=false;messages.replaceChildren(welcomeTemplate.cloneNode(true));showNotice('');input.value='';input.style.height='';input.focus();window.history.replaceState(null,'',location.pathname);});
  const starter = new URLSearchParams(location.search).get('q'); if(starter){input.value=starter.slice(0,2000);input.focus();}
  if(config.deployed&&!base)document.querySelector('#connection').textContent='Opening soon';
})();
