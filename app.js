'use strict';
{
const ST={reading:'Leyendo',read:'Leído',owned:'Pendiente (lo tengo)',wish:'Quiero leer'};
const COLS=['#7a1f2b','#0f4c5c','#3d5a3a','#8a5a1f','#2f3f73','#5b2f4f','#1f6b6b','#9c3d2e','#4a4a4a','#6b4f2a'];
const MES=['E','F','M','A','M','J','J','A','S','O','N','D'];
const MESES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const GEN={'Fiction':'Novela','Juvenile Fiction':'Juvenil','Young Adult Fiction':'Juvenil','Biography & Autobiography':'Biografía','History':'Historia','Science':'Ciencia','Philosophy':'Filosofía','Poetry':'Poesía','Self-Help':'Autoayuda','Business & Economics':'Economía','Psychology':'Psicología','Comics & Graphic Novels':'Cómic','Literary Criticism':'Ensayo','Cooking':'Cocina','Travel':'Viajes','Religion':'Religión','Political Science':'Política','Social Science':'Sociedad','Art':'Arte','Drama':'Teatro','Literary Collections':'Literatura','True Crime':'Crimen real','Health & Fitness':'Salud','Body, Mind & Spirit':'Espiritualidad','Humor':'Humor','Music':'Música','Nature':'Naturaleza','Sports & Recreation':'Deporte','Education':'Educación','Family & Relationships':'Familia','Medical':'Medicina','Computers':'Informática','Mathematics':'Matemáticas','Technology & Engineering':'Tecnología','Law':'Derecho','Language Arts & Disciplines':'Lengua'};
const $=s=>document.getElementById(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const YEAR=new Date().getFullYear();
const col=t=>{let h=0;for(const c of String(t))h=(h*31+c.charCodeAt(0))|0;return COLS[Math.abs(h)%COLS.length]};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const yearOf=b=>b.end?+b.end.slice(0,4):(b.year?+b.year:null);
const stars=n=>n?'<span class="stars">'+'★'.repeat(n)+'</span>':'';
const safeUrl=u=>typeof u==='string'&&/^https:\/\//.test(u)?u:'';
const fmtDate=s=>{const [y,m,d]=s.split('-');return +d+' '+MESES[+m-1]+' '+y};
let books=[],goals={},lastBackup='',tab='inicio',filter='all',selYear=YEAR,editing=null;

/* ---------- storage (solo en este dispositivo) ---------- */
function load(){try{const c=JSON.parse(localStorage.getItem('mislibros')||'null');if(c){books=c.books||[];goals=c.goals||{};lastBackup=c.lastBackup||''}}catch(e){}}
function persist(){try{localStorage.setItem('mislibros',JSON.stringify({books,goals,lastBackup}))}catch(e){toast('No se pudo guardar: el almacenamiento está lleno')}}
load();
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
const putBook=b=>{const i=books.findIndex(x=>x.id===b.id);if(i>=0)books[i]=b;else books.push(b);persist();render()};
const delBook=id=>{books=books.filter(b=>b.id!==id);persist();render()};

function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2800)}

/* ---------- book data lookup ---------- */
function fromGoogle(v,isbn){
 const ids=v.industryIdentifiers||[];const i13=(ids.find(x=>x.type==='ISBN_13')||{}).identifier||isbn||'';
 let cover=((v.imageLinks||{}).thumbnail||(v.imageLinks||{}).smallThumbnail||'').replace(/^http:/,'https:').replace('&edge=curl','');
 const cat=(v.categories||[])[0]||'';const g=cat.split(' / ')[0];
 return{title:[v.title,v.subtitle&&v.title.length<25?v.subtitle:''].filter(Boolean).join(': '),author:(v.authors||[]).join(', '),pages:v.pageCount||null,genre:GEN[g]||g,isbn:i13,cover:safeUrl(cover)}}
async function getJSON(u){const r=await fetch(u);if(!r.ok)throw new Error(r.status);return r.json()}
async function lookupIsbn(isbn){
 try{const d=await getJSON('https://www.googleapis.com/books/v1/volumes?q=isbn:'+isbn);if(d.items&&d.items[0]){const b=fromGoogle(d.items[0].volumeInfo,isbn);if(!b.cover)b.cover='https://covers.openlibrary.org/b/isbn/'+isbn+'-M.jpg?default=false';return b}}catch(e){}
 try{const d=await getJSON('https://openlibrary.org/api/books?bibkeys=ISBN:'+isbn+'&format=json&jscmd=data');const v=d['ISBN:'+isbn];
  if(v)return{title:v.title||'',author:(v.authors||[]).map(a=>a.name).join(', '),pages:v.number_of_pages||null,genre:'',isbn,cover:safeUrl((v.cover||{}).medium||'')||'https://covers.openlibrary.org/b/isbn/'+isbn+'-M.jpg?default=false'}}catch(e){}
 return null}
async function searchBooks(title,author){
 const q='intitle:'+title+(author?'+inauthor:'+author:'');
 const d=await getJSON('https://www.googleapis.com/books/v1/volumes?printType=books&maxResults=8&q='+encodeURIComponent(q).replace(/%2B/g,'+'));
 return(d.items||[]).map(it=>fromGoogle(it.volumeInfo))}

/* ---------- views ---------- */
const ICONS={inicio:'<path d="M4 19V6a2 2 0 0 1 2-2h12v15H6a2 2 0 0 0-2 2"/><path d="M8 8h6"/>',libros:'<path d="M5 4h4v16H5zM10 4h4v16h-4zM15.5 5l3.5-1 2 15-3.5 1z"/>',anos:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',metas:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/>'};
const NAMES={inicio:'Inicio',libros:'Libros',anos:'Años',metas:'Metas'};
$('tabs').innerHTML=Object.keys(NAMES).map(k=>`<button data-t="${k}"><svg viewBox="0 0 24 24">${ICONS[k]}</svg>${NAMES[k]}</button>`).join('');
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.t;render();scrollTo(0,0)}};
const mini=b=>b.cover?`<img class="mini" src="${esc(safeUrl(b.cover))}" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'mini',style:'background:${col(b.title)}'}))">`:`<div class="mini" style="background:${col(b.title)}"></div>`;
function row(b,showAct=true,attr='data-ed'){
 const meta=[b.author,b.status==='read'&&b.end?fmtDate(b.end):(b.status==='read'&&b.year?b.year:''),b.pages?b.pages+' pág.':''].filter(Boolean).map(esc).join(' · ');
 let act='';if(showAct){if(b.status==='reading')act=`<button class="act" data-fin="${esc(b.id)}">Terminado</button>`;else if(b.status==='owned'||b.status==='wish')act=`<button class="act" data-go="${esc(b.id)}">Empezar</button>`}
 return `<div class="row">${mini(b)}<div class="info" ${attr}="${esc(b.id)}" role="button" tabindex="0"><h3>${esc(b.title)}</h3><p>${meta} ${stars(b.rating)}</p></div>${act}</div>`}
const readIn=y=>books.filter(b=>b.status==='read'&&yearOf(b)===y);

function goalBox(y){
 const g=goals[y]||{},r=readIn(y),n=r.length,pg=r.reduce((s,b)=>s+(+b.pages||0),0);
 if(!g.books)return `<div class="goal"><div class="big">${n}</div><p class="mut">libro${n===1?'':'s'} leído${n===1?'':'s'} en ${y}</p><div class="btns"><button class="btn sec2" data-goto="metas">Ponerme un objetivo</button></div></div>`;
 const pct=Math.min(100,Math.round(n/g.books*100));let pace='';
 if(y===YEAR){const d0=new Date(YEAR,0,1),d1=new Date(YEAR+1,0,1),f=(Date.now()-d0)/(d1-d0),diff=Math.round(n-g.books*f);
  pace=n>=g.books?'¡Objetivo cumplido!':diff>0?`Vas ${diff} libro${diff===1?'':'s'} por delante del ritmo`:diff<0?`Vas ${-diff} libro${diff===-1?'':'s'} por detrás del ritmo`:'Vas justo al ritmo';
  const left=g.books-n,ms=12-new Date().getMonth();if(left>0)pace+=` · necesitas ${String(Math.ceil(left/ms*10)/10).replace('.',',')} al mes`}
 let pgs='';if(g.pages){const p2=Math.min(100,Math.round(pg/g.pages*100));pgs=`<p class="mut" style="margin-top:12px">${pg.toLocaleString('es')} de ${(+g.pages).toLocaleString('es')} páginas</p><div class="bar"><i style="width:${p2}%"></i></div>`}
 return `<div class="goal"><div class="big">${n}<span style="font-size:22px;color:var(--mut)"> / ${g.books}</span></div><p class="mut">libros en ${y}</p><div class="bar"><i style="width:${pct}%"></i></div><p class="mut">${esc(pace)}</p>${pgs}</div>`}

function render(){
 for(const k in NAMES){$('v-'+k).classList.toggle('on',k===tab);$('tabs').querySelector(`[data-t=${k}]`).setAttribute('aria-current',k===tab?'page':'false')}
 const nr=readIn(YEAR).length;
 $('sub').textContent=`${nr} leído${nr===1?'':'s'} en ${YEAR} · ${books.filter(b=>b.status==='owned').length} pendientes · ${books.filter(b=>b.status==='wish').length} en la lista de deseos`;
 const days=lastBackup?(Date.now()-new Date(lastBackup))/864e5:Infinity;
 $('backupWarn').hidden=!(books.length>=5&&days>30&&tab!=='metas');
 $('backupWarn').innerHTML=lastBackup?'Hace más de un mes que no haces copia de seguridad. <button class="act" data-goto="metas">Hacer copia</button>':'Tus libros están solo en este móvil. Haz una copia de seguridad de vez en cuando. <button class="act" data-goto="metas">Hacer copia</button>';
 if(tab==='inicio'){
  const reading=books.filter(b=>b.status==='reading');
  $('shelf').innerHTML=reading.length?'<div class="shelf">'+reading.map(b=>b.cover?`<button class="spine img" data-ed="${esc(b.id)}" aria-label="${esc(b.title)}"><img src="${esc(safeUrl(b.cover))}" alt=""></button>`:`<button class="spine" data-ed="${esc(b.id)}" style="background:${col(b.title)}"><b>${esc(b.title)}</b><small>${esc(b.author||'')}</small></button>`).join('')+'</div>'+reading.map(b=>row(b)).join(''):'<div class="empty">No estás leyendo nada ahora mismo.<br>Escanea un libro o empieza uno de tus pendientes.</div>';
  $('goalTitle').textContent='Objetivo '+YEAR;$('goalCard').innerHTML=goalBox(YEAR);
  const rec=books.filter(b=>b.status==='read').sort((a,b)=>String(b.end||b.year||'').localeCompare(String(a.end||a.year||''))).slice(0,5);
  $('recent').innerHTML=rec.length?rec.map(b=>row(b)).join(''):'<div class="empty">Aquí aparecerán los libros que termines.</div>'}
 if(tab==='libros'){
  const cnt=s=>books.filter(b=>s==='all'||b.status===s).length;
  $('filters').innerHTML=[['all','Todos'],['reading','Leyendo'],['read','Leídos'],['owned','Pendientes'],['wish','Quiero leer']].map(([k,l])=>`<button class="chip" data-f="${k}" aria-pressed="${filter===k}">${l} ${cnt(k)}</button>`).join('');
  const q=$('q').value.trim().toLowerCase();
  const l=books.filter(b=>(filter==='all'||b.status===filter)&&(!q||(b.title+' '+(b.author||'')+' '+(b.isbn||'')).toLowerCase().includes(q))).sort((a,b)=>a.title.localeCompare(b.title,'es'));
  $('list').innerHTML=l.length?l.map(b=>row(b)).join(''):'<div class="empty">'+(books.length?'Nada coincide.':'Aún no hay libros. Escanea uno o importa los de tus notas.')+'</div>'}
 if(tab==='anos'){
  const ys=[...new Set([YEAR,...books.filter(b=>b.status==='read').map(yearOf).filter(Boolean)])].sort((a,b)=>b-a);
  $('years').innerHTML=ys.map(y=>`<button class="chip" data-y="${y}" aria-pressed="${y===selYear}">${y}</button>`).join('');
  const r=readIn(selYear),pg=r.reduce((s,b)=>s+(+b.pages||0),0),rt=r.filter(b=>b.rating),avg=rt.length?(rt.reduce((s,b)=>s+b.rating,0)/rt.length).toFixed(1).replace('.',','):'–';
  const m=Array(12).fill(0);let nomonth=0;r.forEach(b=>b.end?m[+b.end.slice(5,7)-1]++:nomonth++);const mx=Math.max(1,...m);
  const gen={};r.forEach(b=>{if(b.genre){const g=b.genre.trim();gen[g]=(gen[g]||0)+1}});const gl=Object.entries(gen).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const top=[...rt].sort((a,b)=>b.rating-a.rating)[0];
  $('yearBody').innerHTML=goalBox(selYear)+`<div class="kpis"><div class="kpi"><b>${r.length}</b><span>libros</span></div><div class="kpi"><b>${pg.toLocaleString('es')}</b><span>páginas</span></div><div class="kpi"><b>${avg}</b><span>nota media</span></div></div>`+
   `<div class="sec"><h2>Por mes</h2><div class="months">${m.map(v=>`<div style="height:${v/mx*100}%">${v?'<span>'+v+'</span>':''}</div>`).join('')}</div><div class="mlab">${MES.map(x=>'<span>'+x+'</span>').join('')}</div>${nomonth?`<p class="note">${nomonth} sin fecha exacta (solo año)</p>`:''}</div>`+
   (gl.length?`<div class="sec"><h2>Géneros</h2>${gl.map(([g,n])=>`<p class="mut" style="margin:6px 0 0">${esc(g)} · ${n}</p><div class="bar" style="margin-top:4px"><i style="width:${n/gl[0][1]*100}%"></i></div>`).join('')}</div>`:'')+
   (top?`<div class="sec"><h2>Tu favorito</h2>${row(top,false)}</div>`:'')+
   `<div class="sec"><h2>Libros leídos en ${selYear}</h2>${r.length?r.sort((a,b)=>(a.end||'9').localeCompare(b.end||'9')).map(b=>row(b,false)).join(''):'<div class="empty">Ningún libro terminado este año todavía.</div>'}</div>`}
 if(tab==='metas'){
  $('goalsForm').innerHTML=[YEAR+1,YEAR,YEAR-1,YEAR-2].map(y=>`<div class="goal" style="margin-bottom:10px"><h3>${y}</h3><div class="two"><div><label for="gb${y}">Libros</label><input class="f" id="gb${y}" data-gy="${y}" data-gk="books" type="number" inputmode="numeric" min="0" value="${esc(goals[y]?.books||'')}"></div><div><label for="gp${y}">Páginas (opcional)</label><input class="f" id="gp${y}" data-gy="${y}" data-gk="pages" type="number" inputmode="numeric" min="0" value="${esc(goals[y]?.pages||'')}"></div></div><p class="mut" style="margin-top:8px">Llevas ${readIn(y).length} libro${readIn(y).length===1?'':'s'}</p></div>`).join('');
  $('lastBk').textContent=lastBackup?'Última copia: '+fmtDate(lastBackup.slice(0,10)):'Aún no has hecho ninguna copia.'}
 $('fab').hidden=tab==='metas';
}

/* ---------- editor ---------- */
let fStatus='read',fRate=0,fCover='';
$('fStatus').innerHTML=Object.entries(ST).map(([k,v])=>`<button type="button" data-s="${k}">${v}</button>`).join('');
$('fRate').innerHTML=[1,2,3,4,5].map(n=>`<button type="button" data-r="${n}" aria-label="${n} estrellas">★</button>`).join('');
function paintEd(){$('fStatus').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===fStatus));$('fRate').querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.r<=fRate));$('yearOnly').hidden=fStatus!=='read'||!!$('fEnd').value;
 const c=$('edCover');if(fCover){c.src=fCover;c.hidden=false;c.onerror=()=>{c.hidden=true}}else c.hidden=true}
$('fStatus').onclick=e=>{const b=e.target.closest('button');if(!b)return;fStatus=b.dataset.s;if(fStatus==='read'&&!$('fEnd').value&&!$('fYear').value)$('fEnd').value=today();if(fStatus==='reading'&&!$('fStart').value)$('fStart').value=today();paintEd()};
$('fRate').onclick=e=>{const b=e.target.closest('button');if(b){fRate=+b.dataset.r===fRate?0:+b.dataset.r;paintEd()}};
$('fEnd').oninput=paintEd;
function fill(d){if(!d)return;if(d.title)$('fTitle').value=d.title;if(d.author)$('fAuthor').value=d.author;if(d.pages)$('fPages').value=d.pages;if(d.genre)$('fGenre').value=d.genre;if(d.isbn)$('fIsbn').value=d.isbn;if(d.cover)fCover=d.cover;paintEd()}
function openEd(b,prefill){editing=b||null;const v=b||{status:filter!=='all'&&tab==='libros'?filter:'reading'};
 $('edT').textContent=b?'Editar libro':'Añadir libro';$('fTitle').value=v.title||'';$('fAuthor').value=v.author||'';$('fPages').value=v.pages||'';$('fGenre').value=v.genre||'';$('fIsbn').value=v.isbn||'';$('fFormat').value=v.format||'Papel';
 $('fStart').value=v.start||(b?'':v.status==='reading'?today():'');$('fEnd').value=v.end||'';$('fYear').value=v.year||'';$('fNotes').value=v.notes||'';fStatus=v.status;fRate=v.rating||0;fCover=safeUrl(v.cover||'');
 $('results').innerHTML='';$('del').hidden=!b;$('del').textContent='Eliminar';fill(prefill);paintEd();$('edSheet').classList.add('on');if(!b&&!prefill)setTimeout(()=>$('fTitle').focus(),50)}
const close=id=>$(id).classList.remove('on');
$('cancel').onclick=()=>close('edSheet');
$('edSheet').onclick=e=>{if(e.target.id==='edSheet')close('edSheet')};
$('save').onclick=()=>{const t=$('fTitle').value.trim();if(!t){$('fTitle').focus();toast('Escribe al menos el título');return}
 const b={...(editing||{id:uid(),created:today()}),title:t,author:$('fAuthor').value.trim(),status:fStatus,pages:+$('fPages').value||null,genre:$('fGenre').value.trim(),isbn:$('fIsbn').value.replace(/[^0-9X]/gi,''),cover:fCover,format:$('fFormat').value,start:$('fStart').value,end:fStatus==='read'?$('fEnd').value:'',year:fStatus==='read'&&!$('fEnd').value?(+$('fYear').value||null):null,rating:fRate,notes:$('fNotes').value.trim()};
 putBook(b);close('edSheet');toast(editing?'Guardado':'Libro añadido')};
$('del').onclick=()=>{if($('del').textContent==='Eliminar'){$('del').textContent='¿Seguro? Pulsa otra vez';return}delBook(editing.id);close('edSheet');toast('Libro eliminado')};
let found=[];
$('findBtn').onclick=async()=>{const t=$('fTitle').value.trim(),isbn=$('fIsbn').value.replace(/\D/g,'');const btn=$('findBtn');
 if(!t&&!isbn){toast('Escribe el título o el ISBN');return}
 if(!navigator.onLine){toast('Necesitas conexión para buscar');return}
 btn.disabled=true;btn.textContent='Buscando…';
 try{if(isbn&&!t){const d=await lookupIsbn(isbn);d?fill(d):toast('No encuentro ese ISBN')}
  else{found=await searchBooks(t,$('fAuthor').value.trim());
   $('results').innerHTML=found.length?'<p class="mut">Toca el tuyo:</p>'+found.map((b,i)=>row({...b,id:i},false,'data-pick')).join(''):'<p class="mut">No he encontrado nada. Rellena los datos a mano.</p>'}}
 catch(e){toast('No se pudo buscar ahora')}
 btn.disabled=false;btn.textContent='Buscar datos y portada'};

/* ---------- live barcode scanner ---------- */
let stream=null,scanning=false,timer=null,reader=null,detector=null;
const cv=document.createElement('canvas');
async function startScan(){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toast('Este navegador no deja usar la cámara');openEd();return}
 $('scMsg').textContent='Apunta al código de barras del libro';$('scanner').classList.add('on');
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false})}
 catch(e){$('scanner').classList.remove('on');toast('Necesito permiso para usar la cámara');return}
 const v=$('vid');v.srcObject=stream;await v.play().catch(()=>{});
 if('BarcodeDetector' in window)try{const f=await BarcodeDetector.getSupportedFormats();if(f.includes('ean_13'))detector=new BarcodeDetector({formats:['ean_13','upc_a']})}catch(e){}
 if(!detector&&!reader&&window.ZXing){const Z=window.ZXing;reader=new Z.MultiFormatReader();reader.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.UPC_A]],[Z.DecodeHintType.TRY_HARDER,true]]))}
 scanning=true;tick()}
async function tick(){if(!scanning)return;const v=$('vid');let code=null;
 if(v.videoWidth){try{
  if(detector){const r=await detector.detect(v);if(r[0])code=r[0].rawValue}
  else if(reader){const w=v.videoWidth,h=v.videoHeight,cw=Math.round(w*.9),ch=Math.round(Math.min(h,w*.45));cv.width=cw;cv.height=ch;cv.getContext('2d',{willReadFrequently:true}).drawImage(v,(w-cw)/2,(h-ch)/2,cw,ch,0,0,cw,ch);
   const Z=window.ZXing;try{code=reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText()}catch(e){}}}catch(e){}}
 if(code&&/^97[89]\d{10}$/.test(code)){gotCode(code);return}
 timer=setTimeout(tick,detector?120:220)}
function stopScan(){scanning=false;clearTimeout(timer);if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$('vid').srcObject=null;$('scanner').classList.remove('on')}
async function gotCode(isbn){stopScan();if(navigator.vibrate)navigator.vibrate(80);
 const dup=books.find(b=>b.isbn===isbn);if(dup){toast('Este libro ya está en tu lista');openEd(dup);return}
 toast('Código leído: buscando el libro…');let d=null;
 if(navigator.onLine)d=await lookupIsbn(isbn);
 openEd(null,d||{isbn});toast(d?'¡Encontrado! Revisa y guarda':'No lo encuentro: escribe el título y pulsa «Buscar»')}
$('scanBtn').onclick=startScan;
$('scCancel').onclick=stopScan;
$('scManual').onclick=()=>{stopScan();openEd();setTimeout(()=>$('fIsbn').focus(),60)};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&scanning)stopScan()});

/* ---------- import from notes ---------- */
let imStatus='read';
$('imStatus').innerHTML=Object.entries(ST).map(([k,v])=>`<button type="button" data-s="${k}">${v}</button>`).join('');
function paintIm(){$('imStatus').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===imStatus));$('imYearBox').hidden=imStatus!=='read'}
$('imStatus').onclick=e=>{const b=e.target.closest('button');if(b){imStatus=b.dataset.s;paintIm()}};
$('openImport').onclick=()=>{$('imYear').value=YEAR;$('imProg').textContent='';paintIm();$('imSheet').classList.add('on')};
$('imCancel').onclick=()=>close('imSheet');
$('imSheet').onclick=e=>{if(e.target.id==='imSheet')close('imSheet')};
const parse=txt=>txt.split('\n').map(l=>l.replace(/^[\s\-•*·\d.)]+/,'').trim()).filter(Boolean).map(l=>{const m=l.split(/\s[–—-]\s|,\s|\s\(|\sde\s(?=[A-ZÁÉÍÓÚ])/);return{title:m[0].trim(),author:(m[1]||'').replace(/\)$/,'').trim()}});
$('imGo').onclick=async()=>{const items=parse($('imText').value);if(!items.length){toast('Pega primero tu lista');return}
 const y=+$('imYear').value||null,btn=$('imGo');btn.disabled=true;let ok=0;
 for(const [i,it] of items.entries()){$('imProg').textContent=`Buscando ${i+1} de ${items.length}: ${it.title}`;let d=null;
  if(navigator.onLine)try{const r=await searchBooks(it.title,it.author);d=r.find(x=>x.cover)||r[0]||null;if(d)ok++}catch(e){}
  books.push({id:uid(),created:today(),title:it.title,author:it.author||d?.author||'',pages:d?.pages||null,genre:d?.genre||'',isbn:d?.isbn||'',cover:d?.cover||'',format:'Papel',status:imStatus,start:'',end:'',year:imStatus==='read'?y:null,rating:0,notes:''})}
 persist();render();btn.disabled=false;$('imText').value='';$('imProg').textContent='';close('imSheet');
 toast(`${items.length} libros importados${navigator.onLine?` (${ok} con datos encontrados)`:''}. Toca uno para corregirlo.`)};

/* ---------- backup ---------- */
function merge(data){const inc=Array.isArray(data)?data:(data&&data.books)||[];let n=0;
 for(const b of inc){if(!b||!b.title)continue;const x={...b,id:String(b.id||uid())};delete x.kind;const i=books.findIndex(z=>z.id===x.id);if(i>=0)books[i]=x;else{books.push(x);n++}}
 if(data&&data.goals)goals={...goals,...data.goals};persist();render();return n}
$('exportBtn').onclick=async()=>{const name='mis-libros-'+today()+'.json';const file=new File([JSON.stringify({app:'mis-libros',v:1,books,goals},null,1)],name,{type:'application/json'});
 lastBackup=new Date().toISOString();
 try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'Copia de Mis libros'});persist();render();toast('Copia guardada');return}}catch(e){if(e.name==='AbortError'){load();return}}
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=name;document.body.appendChild(a);a.click();a.remove();persist();render();toast('Copia descargada')};
$('restoreFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const n=merge(JSON.parse(await f.text()));toast(n+' libros nuevos recuperados')}catch(err){toast('Ese archivo no es una copia válida')}};
$('pasteOpen').onclick=()=>{$('pasteBox').hidden=false;$('pasteText').focus()};
$('pasteGo').onclick=()=>{try{const n=merge(JSON.parse($('pasteText').value));$('pasteText').value='';$('pasteBox').hidden=true;toast(n+' libros añadidos')}catch(e){toast('No reconozco esos datos. Cópialos otra vez.')}};

/* ---------- events ---------- */
document.addEventListener('click',e=>{const t=e.target.closest('[data-ed],[data-fin],[data-go],[data-f],[data-y],[data-goto],[data-pick]');if(!t)return;
 if(t.dataset.pick!==undefined){fill(found[+t.dataset.pick]);$('results').innerHTML='';return}
 if(t.dataset.fin){const b=books.find(x=>x.id===t.dataset.fin);openEd(b);fStatus='read';$('fEnd').value=today();paintEd();return}
 if(t.dataset.go){const b=books.find(x=>x.id===t.dataset.go);putBook({...b,status:'reading',start:today()});toast('¡A leer! Lo tienes en Inicio');return}
 if(t.dataset.ed){const b=books.find(x=>x.id===t.dataset.ed);if(b)openEd(b);return}
 if(t.dataset.f){filter=t.dataset.f;render();return}
 if(t.dataset.y){selYear=+t.dataset.y;render();return}
 if(t.dataset.goto){tab=t.dataset.goto;render();scrollTo(0,0)}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches&&e.target.matches('[role=button]'))e.target.click();if(e.key==='Escape'){close('edSheet');close('imSheet');if(scanning)stopScan()}});
$('q').oninput=render;
$('add').onclick=()=>openEd();
$('goalsForm').addEventListener('change',e=>{const i=e.target;if(!i.dataset.gy)return;const y=i.dataset.gy;goals[y]={...(goals[y]||{}),[i.dataset.gk]:+i.value||null};persist();render();toast('Objetivo guardado')});
render();

/* lazy-load the barcode library (cached offline by the service worker) */
{const s=document.createElement('script');s.src='zxing.min.js';s.async=true;document.head.appendChild(s)}
/* install banner */
{const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;let dismissed=false;try{dismissed=localStorage.getItem('instX')==='1'}catch(e){}
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);let evt=null;
 if(!standalone&&!dismissed){
  if(ios){$('instTxt').textContent=/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)?'Ábrela en Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».':'Pulsa Compartir (el cuadrado con la flecha) y luego «Añadir a pantalla de inicio».';$('install').hidden=false}
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();evt=e;$('instTxt').textContent='Tenla en tu pantalla de inicio, a pantalla completa y sin conexión.';$('instBtn').hidden=false;$('install').hidden=false});
  if(!ios&&/android/i.test(navigator.userAgent))setTimeout(()=>{if(!evt){$('instTxt').textContent='Pulsa el menú ⋮ del navegador y luego «Instalar app» o «Añadir a pantalla de inicio».';$('install').hidden=false}},2500)}
 $('instBtn').onclick=async()=>{if(!evt)return;evt.prompt();const r=await evt.userChoice.catch(()=>({}));evt=null;if(r.outcome==='accepted')$('install').hidden=true};
 $('instX').onclick=()=>{$('install').hidden=true;try{localStorage.setItem('instX','1')}catch(e){}};
 window.addEventListener('appinstalled',()=>{$('install').hidden=true;toast('¡Instalada! Ya la tienes en tu pantalla de inicio')})}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
