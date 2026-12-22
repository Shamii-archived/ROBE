(() => {
  const CATEGORIES = ['T-Shirts','Shirts','Trousers','Jeans','Shorts','Jackets','Hoodies','Sweaters','Shoes','Accessories'];
  const DB_NAME = 'robe-wardrobe-v1';
  const DB_STORE = 'items';
  const DEFAULT_PROFILE = { name: 'Style seeker', location: '', styles: [], colours: [], occasion: 'Everyday' };
  let items = [];
  let profile = { ...DEFAULT_PROFILE };
  let page = 'home';
  let categoryFilter = 'All';
  let query = '';
  let occasion = 'Everyday';
  let selectedFit = 0;
  let presentationMode = 'flat';
  let editingId = null;
  let pendingImage = '';
  let toastTimer;
  const $ = (s, root = document) => root.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB is unavailable'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(DB_STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  async function readItems() {
    try { const db = await dbPromise; return await new Promise((resolve, reject) => { const r = db.transaction(DB_STORE).objectStore(DB_STORE).getAll(); r.onsuccess = () => resolve(r.result || []); r.onerror = () => reject(r.error); }); }
    catch { try { return JSON.parse(localStorage.getItem('robe-items') || '[]'); } catch { return []; } }
  }
  async function writeItem(item) {
    try { const db = await dbPromise; await new Promise((resolve, reject) => { const r = db.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).put(item); r.onsuccess = resolve; r.onerror = () => reject(r.error); }); }
    catch { const all = items.filter(x => x.id !== item.id).concat(item); localStorage.setItem('robe-items', JSON.stringify(all)); }
  }
  async function removeItem(id) {
    try { const db = await dbPromise; await new Promise((resolve, reject) => { const r = db.transaction(DB_STORE, 'readwrite').objectStore(DB_STORE).delete(id); r.onsuccess = resolve; r.onerror = () => reject(r.error); }); }
    catch { localStorage.setItem('robe-items', JSON.stringify(items.filter(x => x.id !== id))); }
  }
  const saveProfile = () => localStorage.setItem('robe-profile', JSON.stringify(profile));
  function dateString() { return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()); }
  function imageMarkup(item, cls = '') { return item?.image ? `<img class="${cls}" src="${item.image}" alt="${esc(item.category)} in ${esc(item.color)}">` : `<span class="${cls ? 'photo-placeholder' : 'flat-placeholder'}"></span>`; }
  function getFits() {
    if (!items.length) return [];
    const tops = items.filter(i => ['T-Shirts','Shirts','Hoodies','Sweaters'].includes(i.category));
    const bottoms = items.filter(i => ['Trousers','Jeans','Shorts'].includes(i.category));
    const shoes = items.filter(i => i.category === 'Shoes');
    const outer = items.filter(i => ['Jackets','Sweaters','Hoodies'].includes(i.category));
    const compatible = (a,b) => {
      const c1=(a.color||'').toLowerCase(), c2=(b.color||'').toLowerCase();
      const neutral=['black','white','cream','beige','grey','gray','navy','denim','brown'];
      return c1===c2 || neutral.some(c=>c1.includes(c)||c2.includes(c));
    };
    const pairs=[];
    tops.forEach(top=>bottoms.forEach(bottom=>pairs.push({top,bottom,score:(compatible(top,bottom)?2:0)+(top.category==='Shirts'?1:0)})));
    pairs.sort((a,b)=>b.score-a.score);
    const result=[];
    pairs.slice(0,3).forEach((pair,index)=>{
      const chosen=[pair.top,pair.bottom];
      const shoe=shoes[index%Math.max(1,shoes.length)]; if(shoe) chosen.push(shoe);
      if((occasion==='Formal'||occasion==='Family gathering')&&outer.length) chosen.push(outer[index%outer.length]);
      const colors=chosen.map(x=>x.color.toLowerCase());
      const coordinated=colors.some(c=>['black','white','cream','beige','grey','gray','navy','denim'].some(n=>c.includes(n)));
      result.push({name:['Easy layers','Everyday edit','The considered look'][index],occasion,items:chosen,reason:coordinated?'A neutral anchor brings these pieces together for an easy, balanced look.':'A relaxed colour mix makes this a simple, wearable combination.'});
    });
    if(result.length===0 && tops.length) result.push({name:'A starting point',occasion,items:[tops[0]],reason:'Add a pair of bottoms to complete this outfit with pieces you already own.'});
    return result;
  }
  function navActive() { document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page)); }
  function go(next) { page=next; categoryFilter='All'; query=''; $('#crumb').textContent=({home:'OVERVIEW',wardrobe:'MY WARDROBE',outfits:"TODAY'S FITS",profile:'STYLE PROFILE'})[page]; navActive(); render(); window.scrollTo(0,0); $('#sidebar').classList.remove('open'); }
  function emptyState(title,copy,button='Add your first piece') { return `<div class="empty-card"><span class="empty-symbol">✳</span><h3>${title}</h3><p>${copy}</p><button class="button button-dark" data-action="add">${button}<span>↗</span></button></div>`; }
  function fitCard(fit,index) { return `<article class="fit-card" data-fit="${index}"><div class="fit-image"><span class="fit-number">LOOK 0${index+1}</span><span class="fit-badge">${esc(fit.occasion)}</span>${fit.items.slice(0,3).map(i=>`<span class="garment">${imageMarkup(i,'')}</span>`).join('')}</div><div class="fit-info"><h3>${esc(fit.name)}</h3><p>${fit.items.map(i=>esc(i.category)).join(' · ')}</p><div class="fit-tags">${fit.items.map(i=>`<span>${esc(i.color)}</span>`).join('')}</div></div></article>`; }
  function renderHome() {
    const fits=getFits();
    return `<div class="welcome-row"><div><p class="eyebrow">${esc(dateString().toUpperCase())} <span style="margin-left:8px;color:#b6b6ae">·</span> WELCOME BACK</p><h1>Good morning, <span>${esc(profile.name.split(' ')[0]||'there')}.</span></h1><p class="subheading">A little inspiration from the pieces you already own.</p></div><button class="button" data-page="wardrobe">Your wardrobe <span>↗</span></button></div>
    <div class="hero-grid"><section class="hero-card hero-visual"><div class="hero-copy"><p class="eyebrow">YOUR CLOSET, CONSIDERED</p><h2>Get dressed with a little more intention.</h2><p>Discover new combinations in your wardrobe, one thoughtful outfit at a time.</p><button class="button" data-page="outfits">Explore today's fits <span>↗</span></button></div><div class="hero-card-art"><span class="art-circle"></span><span class="art-torso"></span><span class="art-pants"></span></div></section><section class="hero-card weather-card"><div><div class="weather-top"><p class="eyebrow">A NOTE ON THE WEATHER</p><span class="weather-icon">☼</span></div><div class="weather-degree">—°</div><div class="weather-caption">Add a location for a weather-aware edit.</div></div><div class="weather-location"><span>${profile.location?esc(profile.location):'No location added'}</span><button class="text-link" data-page="profile">Set location →</button></div></section></div>
    <div class="section-head"><div><p class="eyebrow">CURATED FROM YOUR CLOSET</p><h2>Today's fits</h2></div><button class="text-link" data-page="outfits">View all fits →</button></div>
    ${fits.length?`<div class="fit-grid">${fits.slice(0,3).map(fitCard).join('')}</div>`:emptyState('Your next favourite outfit starts here.','Add a few pieces from your own wardrobe and we’ll find combinations using only what you have.')}
    <div class="wardrobe-strip"><div><strong>Your wardrobe</strong><p>${items.length?`${items.length} piece${items.length===1?'':'s'} in your collection`:'A space for the clothes you already love'}</p></div><button class="button" data-page="wardrobe">Open wardrobe <span>↗</span></button></div>`;
  }
  function renderWardrobe() {
    const list=items.filter(i=>(categoryFilter==='All'||i.category===categoryFilter)&&(!query||`${i.category} ${i.color} ${i.description}`.toLowerCase().includes(query.toLowerCase())));
    return `<div class="page-heading"><div><p class="eyebrow">THE PIECES THAT MAKE YOU, YOU</p><h1>My wardrobe</h1><p>${items.length?`${items.length} piece${items.length===1?'':'s'} and counting.`:'Your collection, all in one place.'}</p></div><button class="button button-dark" data-action="add">＋ Add a piece</button></div>
    <div class="filter-row">${['All',...CATEGORIES].map(c=>`<button class="filter-chip ${c===categoryFilter?'active':''}" data-filter="${esc(c)}">${esc(c)}</button>`).join('')}<input class="search-input" id="wardrobe-search" placeholder="Search your wardrobe..." value="${esc(query)}" aria-label="Search wardrobe"></div>
    <div class="item-grid">${list.length?list.map(i=>`<article class="item-card"><div class="item-photo">${i.image?`<img src="${i.image}" alt="${esc(i.category)} in ${esc(i.color)}">`:'<span class="photo-placeholder"></span>'}</div><div class="item-actions"><button class="item-action" aria-label="Edit ${esc(i.category)}" data-edit="${i.id}">✎</button><button class="item-action" aria-label="Delete ${esc(i.category)}" data-delete="${i.id}">×</button></div><div class="item-meta"><h3>${esc(i.color)} ${esc(i.category)}</h3><p>${esc(i.pattern)}${i.description?' · '+esc(i.description):''}</p></div></article>`).join(''):(items.length?`<div class="empty-card wardrobe-empty"><h3>No pieces found</h3><p>Try another search or category.</p></div>`:`<div class="wardrobe-empty">${emptyState('A wardrobe with room to grow.','Upload photos of clothes you own. Your pieces stay in this browser, ready to style.')}</div>`)}</div>`;
  }
  function renderOutfits() {
    const fits=getFits(); const fit=fits[Math.min(selectedFit,Math.max(0,fits.length-1))];
    const occasionOptions=['Everyday','School','University','Casual outing','Family gathering','Formal event','Party','Wedding'];
    return `<div class="page-heading"><div><p class="eyebrow">THOUGHTFUL COMBINATIONS, FROM YOUR CLOSET</p><h1>Today's fits</h1><p>Every look uses pieces from your wardrobe.</p></div></div><div class="occasion-row"><label for="occasion-select">STYLE FOR</label><select id="occasion-select">${occasionOptions.map(o=>`<option ${occasion===o?'selected':''}>${o}</option>`).join('')}</select><span class="visual-note">Weather and AI styling can be connected when a server is configured.</span></div>
    ${fits.length?`<div class="outfit-layout"><div>${fits.map((f,i)=>`<article class="outfit-detail ${i===selectedFit?'selected':''}" data-select-fit="${i}"><div class="outfit-detail-top"><div><h3>${esc(f.name)}</h3><p>${esc(f.reason)}</p></div><span class="selected-dot">${i===selectedFit?'✓':''}</span></div><div class="fit-tags">${f.items.map(x=>`<span>${esc(x.color)} ${esc(x.category)}</span>`).join('')}</div></article>`).join('')}</div><section class="presentation"><span class="presentation-label">OUTFIT PREVIEW</span><div class="mode-switch"><button class="${presentationMode==='flat'?'active':''}" data-mode="flat">Flat lay</button><button class="${presentationMode==='mannequin'?'active':''}" data-mode="mannequin">Mannequin</button></div>${presentationMode==='flat'?`<div class="flatlay">${fit.items.map(i=>`<span class="flat-item">${imageMarkup(i,'')}</span>`).join('')}</div>`:`<div class="mannequin"><span class="mannequin-head"></span><span class="mannequin-neck"></span><span class="mannequin-body"></span><span class="mannequin-legs"></span>${fit.items[0]?.image?`<img class="mannequin-garment" src="${fit.items[0].image}" alt="Uploaded outfit piece">`:''}</div>`}<p class="visual-note">Preview uses your item photos. Styling suggestions are not product photography.</p></section></div>`:emptyState('Let’s make something from your wardrobe.','We need at least one top and one bottom to suggest a complete outfit. Add pieces you own to get started.')}`;
  }
  function renderProfile() {
    const styles=['Casual','Smart casual','Formal','Streetwear','Minimalist','Business casual','Sporty'];
    const colors=['Black','White','Navy','Earth tones','Pastels','Blue','Green'];
    return `<div class="page-heading"><div><p class="eyebrow">A FEW DETAILS, ENTIRELY YOURS</p><h1>Your style profile</h1><p>Make recommendations feel more like you.</p></div></div><div class="style-grid"><div><section class="settings-card"><h2>Your point of view</h2><p>Pick the styles and colours you find yourself reaching for.</p><div class="setting-field"><label>STYLES YOU LIKE</label><div class="choice-list">${styles.map(s=>`<button class="choice ${profile.styles.includes(s)?'active':''}" data-style="${esc(s)}">${esc(s)}</button>`).join('')}</div></div><div class="setting-field"><label>FAVOURITE COLOURS</label><div class="choice-list">${colors.map(s=>`<button class="choice ${profile.colours.includes(s)?'active':''}" data-color="${esc(s)}">${esc(s)}</button>`).join('')}</div></div><div class="setting-field"><label for="profile-occasion">COMMON OCCASION</label><select id="profile-occasion"><option ${profile.occasion==='Everyday'?'selected':''}>Everyday</option><option ${profile.occasion==='School'?'selected':''}>School</option><option ${profile.occasion==='University'?'selected':''}>University</option><option ${profile.occasion==='Family gathering'?'selected':''}>Family gathering</option></select></div><div class="save-row"><small>Your choices are saved on this device.</small><button class="button button-dark" id="save-profile">Save preferences <span>↗</span></button></div></section></div><div><section class="settings-card"><h2>Your details</h2><p>These help make your styling space feel like yours.</p><div class="setting-field"><label for="profile-name">WHAT SHOULD WE CALL YOU?</label><input id="profile-name" value="${esc(profile.name)}" maxlength="40"></div><div class="setting-field"><label for="profile-location">LOCATION <span class="optional">OPTIONAL</span></label><input id="profile-location" value="${esc(profile.location)}" placeholder="City or town"></div><button class="button" id="save-details">Save details <span>↗</span></button></section><section class="settings-card"><h2>Your privacy</h2><p class="privacy-note">Your item photos and profile are stored in this browser on this device. This MVP has no sign-in or cloud sync. Avoid using a shared device if you want to keep this collection private.</p><button class="button" id="delete-wardrobe">Clear my wardrobe</button></section></div></div>`;
  }
  function render() {
    const root=$('#page-content');
    root.innerHTML=page==='home'?renderHome():page==='wardrobe'?renderWardrobe():page==='outfits'?renderOutfits():renderProfile();
    $('#wardrobe-count').textContent=items.length;
    $('#sidebar-name').textContent=profile.name||'Style seeker';
  }
  function openModal(item=null) {
    editingId=item?.id||null; pendingImage=item?.image||'';
    $('#modal-title').textContent=item?'Edit your piece.':'A piece you own.';
    $('#upload-label').textContent=item?.image?'Replace photo':'Choose a photo';
    $('#upload-preview').innerHTML=item?.image?`<img src="${item.image}" alt="Selected item">`:'＋';
    $('#item-category').innerHTML=CATEGORIES.map(c=>`<option ${item?.category===c?'selected':''}>${c}</option>`).join('');
    $('#item-color').value=item?.color||''; $('#item-pattern').value=item?.pattern||'Solid'; $('#item-description').value=item?.description||'';
    $('#item-image').required=!item?.image; $('#form-error').textContent=''; $('#modal').hidden=false;
  }
  function closeModal() { $('#modal').hidden=true; $('#item-form').reset(); pendingImage=''; }
  function toast(msg) { const t=$('#toast'); t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600); }
  document.addEventListener('click', async e => {
    const pageBtn=e.target.closest('[data-page]'); if(pageBtn){go(pageBtn.dataset.page);return;}
    const action=e.target.closest('[data-action]'); if(action?.dataset.action==='add'){openModal();return;}
    const filter=e.target.closest('[data-filter]'); if(filter){categoryFilter=filter.dataset.filter;render();return;}
    const edit=e.target.closest('[data-edit]'); if(edit){openModal(items.find(i=>i.id===edit.dataset.edit));return;}
    const del=e.target.closest('[data-delete]'); if(del){const item=items.find(i=>i.id===del.dataset.delete);if(item&&confirm(`Remove ${item.color} ${item.category} from your wardrobe?`)){items=items.filter(i=>i.id!==item.id);await removeItem(item.id);render();toast('Piece removed from your wardrobe.');}return;}
    const sel=e.target.closest('[data-select-fit]'); if(sel){selectedFit=Number(sel.dataset.selectFit);render();return;}
    const mode=e.target.closest('[data-mode]'); if(mode){presentationMode=mode.dataset.mode;render();return;}
    const style=e.target.closest('[data-style]'); if(style){toggleChoice(profile.styles,style.dataset.style);render();return;}
    const color=e.target.closest('[data-color]'); if(color){toggleChoice(profile.colours,color.dataset.color);render();return;}
    if(e.target.closest('#save-profile')){profile.occasion=$('#profile-occasion').value;saveProfile();toast('Style preferences saved.');return;}
    if(e.target.closest('#save-details')){profile.name=$('#profile-name').value.trim()||'Style seeker';profile.location=$('#profile-location').value.trim();saveProfile();render();toast('Your details are saved.');return;}
    if(e.target.closest('#delete-wardrobe')){if(confirm('Clear all clothing photos and wardrobe items from this device? This cannot be undone.')){items=[];try{const db=await dbPromise;await new Promise((resolve,reject)=>{const r=db.transaction(DB_STORE,'readwrite').objectStore(DB_STORE).clear();r.onsuccess=resolve;r.onerror=()=>reject(r.error);});}catch{localStorage.removeItem('robe-items');}render();toast('Your wardrobe has been cleared.');}return;}
    if(e.target.closest('#modal-close')||e.target.id==='modal'){closeModal();return;}
    if(e.target.closest('#help-btn')){alert('ROBE helps you build outfits from the clothes you add. Your data is stored in this browser. Weather, AI recognition, user accounts and secure cloud storage need a server setup and are not active in this MVP.');return;}
    if(e.target.closest('#menu-btn')){$('#sidebar').classList.toggle('open');return;}
    if(e.target.closest('#save-profile'))return;
  });
  function toggleChoice(arr,value){const i=arr.indexOf(value);if(i<0)arr.push(value);else arr.splice(i,1);saveProfile();}
  document.addEventListener('change',e=>{if(e.target.id==='occasion-select'){occasion=e.target.value;selectedFit=0;render();}});
  document.addEventListener('input',e=>{if(e.target.id==='wardrobe-search'){query=e.target.value;const pos=e.target.selectionStart;render();const input=$('#wardrobe-search');input.focus();input.setSelectionRange(pos,pos);}});
  $('#item-image').addEventListener('change',e=>{const file=e.target.files?.[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){ $('#form-error').textContent='Choose a JPG, PNG or WebP image.';e.target.value='';return;}if(file.size>8*1024*1024){$('#form-error').textContent='This image is larger than 8 MB. Choose a smaller photo.';e.target.value='';return;}const reader=new FileReader();reader.onload=()=>{pendingImage=reader.result;$('#upload-preview').innerHTML=`<img src="${pendingImage}" alt="Selected item">`;$('#upload-label').textContent=file.name;$('#form-error').textContent='';};reader.onerror=()=>$('#form-error').textContent='That photo could not be opened. Try another.';reader.readAsDataURL(file);});
  $('#item-form').addEventListener('submit',async e=>{e.preventDefault();if(!pendingImage){$('#form-error').textContent='Add a photo of this clothing item.';return;}const old=items.find(i=>i.id===editingId);const item={id:editingId||crypto.randomUUID(),image:pendingImage,category:$('#item-category').value,color:$('#item-color').value.trim(),pattern:$('#item-pattern').value,description:$('#item-description').value.trim(),createdAt:old?.createdAt||Date.now()};try{await writeItem(item);items=items.filter(i=>i.id!==item.id).concat(item);closeModal();render();toast(editingId?'Piece updated.':'Added to your wardrobe.');}catch{$('#form-error').textContent='Could not save that photo. Check available storage and try a smaller image.';}});
  $('#today-date').textContent=dateString();
  try{const saved=JSON.parse(localStorage.getItem('robe-profile')||'null');if(saved)profile={...DEFAULT_PROFILE,...saved};}catch{}
  readItems().then(found=>{items=found;render();});
  go('home');
})();
