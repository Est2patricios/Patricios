(()=>{
'use strict';
const PALETTE=['#1d4ed8','#0369a1','#0e7490','#0f766e','#4338ca','#6d28d9','#334155','#be123c','#c2410c','#a16207','#15803d','#0b1f3d'];
const BANNER_COLORS=['#0b1f3d','#0d2547','#12315f','#1d4f9f','#0e4a5f','#1c2b4a','#26345a','#102a43'];
const EMOJIS=['🚒','🚨','🚑','🚓','🚛','🚁','🚤','🔥','💧','🌊','🧯','🧪','💨','🪓','🔨','🔧','🪛','🛠️','⚙️','🔩','⛏️','🗜️','⛓️','🪝','🧲','✂️','⛑️','🦺','🧤','🥽','😷','🩺','🩹','🪜','🪢','🧗','🔦','💡','⚡','🔋','🔌','📻','📡','📢','🧰','📦','🎒','🗃️','🧳','🔒','🔑','📋','📌','🏷️'];
const TIPOS=['Pesada','Cisterna','Escalante','Liviana'];
const ESTADOS=['Para servicio','Fuera de servicio'];
const SUBS=[['materiales','Materiales','🧰','#0369a1'],['caja','Caja','📦','#4338ca'],['bolsa','Bolsa','🎒','#0f766e']];
const ICONS={
pencil:'<path d="M12 20h9M16.500 3.500a2.100 2.100 0 013 3L7 19l-4 1 1-4z"/>',
trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
plus:'<path d="M12 5v14M5 12h14"/>',
sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>',
moon:'<path d="M21 12.800A9 9 0 1111.200 3a7 7 0 009.800 9.800z"/>',
left:'<path d="M19 12H5M12 19l-7-7 7-7"/>',
play:'<path d="M6 4l14 8-14 8z" fill="currentColor"/>',
x:'<path d="M6 6l12 12M18 6L6 18"/>',
camera:'<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13.500" r="3.500"/>',
image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
save:'<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
up:'<path d="M12 21V9M7 14l5-5 5 5M4 4h16"/>',
chevup:'<path d="M6 15l6-6 6 6"/>',
chevdown:'<path d="M6 9l6 6 6-6"/>'
};
const ico=(n)=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','2');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.setAttribute('aria-hidden','true');s.innerHTML=ICONS[n];return s;};
const $=(s,r=document)=>r.querySelector(s);
function el(tag,props,...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props||{})){if(v==null||v===false)continue;if(k==='class')e.className=v;else if(k==='text')e.textContent=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e)e[k]=v;else e.setAttribute(k,v===true?'':v);}for(const c of kids.flat(Infinity)){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(c));}return e;}
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-3);
const HEX=/^#[0-9a-f]{6}$/i;

/* ---------- Estado y almacenamiento ---------- */
let S={units:[],banner:{kind:'color',color:'#0d2547',mediaId:null}};
const CFG=window.INV_CONFIG||{};
const sb=(window.supabase&&CFG.url&&CFG.key)?window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true}}):null;
const BUCKET='media',MAXB=20*1024*1024;
const persistOK=true;
let timer=null,downloads=null,canEdit=false,rev=0,dirty=false,saving=false,retry=false,loadErr=false,ready=false;
const openSet=new Set(),closedSub=new Set();
let q='',fEstado='';
const userErr=m=>{const e=new Error(m);e.userMsg=m;return e;};
function setSync(t){const n=document.getElementById('syncTxt');if(n)n.textContent=t||'';}
function save(){if(!canEdit)return;dirty=true;clearTimeout(timer);timer=setTimeout(flush,400);setSync('Guardando…');}
async function flush(){if(saving||!dirty||!canEdit)return;saving=true;dirty=false;retry=false;
try{const{data,error}=await sb.from('inventario').update({rev:rev+1,state:S}).eq('id',1).eq('rev',rev).select('rev');
if(error){if(error.code==='42501'||/jwt|permission|row-level/i.test(error.message||'')){toast('La sesión venció. Volvé a entrar.');await lock();}else throw error;}
else if(!data||!data.length){dirty=false;toast('Alguien más guardó cambios antes. Se recargó la página: repetí tu último cambio.');await pull(true);}
else{rev=data[0].rev;if(!dirty)setSync('Guardado ✓');}}
catch(e){console.error(e);dirty=true;retry=true;setSync('Sin guardar');toast('No se pudo guardar. Reintento en unos segundos…');setTimeout(flush,4000);}
saving=false;if(dirty&&!retry)flush();}
const defaultState=()=>({units:[],banner:{kind:'color',color:'#0d2547',mediaId:null}});
async function pull(force){try{if(!sb)throw new Error('config');const{data,error}=await sb.from('inventario').select('rev,state').eq('id',1).maybeSingle();if(error)throw error;if(!data)throw new Error('sin fila');loadErr=false;
if(!force&&data.rev===rev&&ready)return;rev=data.rev;S=Object.assign(defaultState(),data.state||{});ready=true;migrate();render();}
catch(e){console.error(e);if(!ready){loadErr=true;render();}}}
async function poll(){if(!sb||document.hidden||saving||dirty||stack.length)return;try{const{data}=await sb.from('inventario').select('rev').eq('id',1).maybeSingle();if(data&&data.rev!==rev&&!dirty&&!saving&&!stack.length)await pull(true);}catch(e){}}
setInterval(poll,15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
async function lock(){canEdit=false;try{await sb.auth.signOut();}catch(e){}paintEdit();render();}
function paintEdit(){const b=document.getElementById('editBtn');if(b)b.textContent=canEdit?'Salir de edición':'Editar';if(!canEdit)setSync('');}
function loginForm(){let em,pw;const body=el('div',{},el('label',{class:'fld'},el('span',{text:'Correo'}),em=el('input',{type:'email',id:'edmail',autocomplete:'username'})),el('label',{class:'fld'},el('span',{text:'Contraseña'}),pw=el('input',{type:'password',id:'edpass',autocomplete:'current-password'})),el('p',{class:'none',text:'Solo quien carga el inventario necesita entrar. Para consultar no hace falta.'}));
modal('Entrar a editar',body,{save:'Entrar',onSave:async()=>{if(!em.value.trim()||!pw.value){toast('Completá correo y contraseña.');return false;}toast('Verificando…');const{error}=await sb.auth.signInWithPassword({email:em.value.trim(),password:pw.value});if(error){toast('Correo o contraseña incorrectos.');return false;}canEdit=true;paintEdit();render();toast('Modo edición activado.');}});}
function allIds(){const acc=[];S.units.forEach(u=>mediaOf(u,acc));if(S.banner&&S.banner.mediaId)acc.push(S.banner.mediaId);if(S.brand&&S.brand.mediaId)acc.push(S.brand.mediaId);return[...new Set(acc)];}
const pubUrl=id=>CFG.url.replace(/\/$/,'')+'/storage/v1/object/public/'+BUCKET+'/'+id;
class Urls extends Map{get(id){return super.get(id)||(id&&sb?pubUrl(id):undefined);}}
const urls=new Urls();
const rid=()=>{const a=new Uint8Array(10);crypto.getRandomValues(a);return[...a].map(x=>x.toString(16).padStart(2,'0')).join('');};
async function upload(blob){if(blob.size>MAXB)throw userErr('El archivo pesa más de 20 MB. Elegí uno más liviano.');
const id=rid();const{error}=await sb.storage.from(BUCKET).upload(id,blob,{contentType:blob.type||'application/octet-stream',upsert:false});
if(error){console.error(error);throw userErr(/jwt|row-level|unauthor/i.test(error.message||'')?'La sesión venció. Volvé a entrar.':'No se pudo subir el archivo. Revisá la conexión.');}return id;}
async function addMedia(blob){if(!canEdit)throw userErr('Entrá en modo edición para cargar archivos.');const id=await upload(blob);urls.set(id,URL.createObjectURL(blob));return id;}
function dropMedia(id){if(!id)return;const u=Map.prototype.get.call(urls,id);if(u&&u.startsWith('blob:'))URL.revokeObjectURL(u);urls.delete(id);if(canEdit&&sb)sb.storage.from(BUCKET).remove([id]).catch(()=>{});}
async function shrink(file,max,type='image/jpeg'){try{const bmp=await createImageBitmap(file);const sc=Math.min(1,max/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,type,.85))||file;}catch(e){return file;}}

/* ---------- Modelo ---------- */
function newSection(name,color,emoji){return{id:uid(),name,color,emoji,subs:SUBS.map(([key,n,e,c])=>({id:uid(),key,name:n,emoji:e,color:c,items:[]}))};}
function defaultSections(){return[newSection('Primera Persiana A/C','#1d4ed8','🚒'),newSection('Segunda Persiana A/C','#4338ca','🚒'),newSection('Primera Persiana Chofer','#0e7490','🚒'),newSection('Segunda Persiana Chofer','#0f766e','🚒'),newSection('Cabina A/C','#6d28d9','🧑‍🚒'),newSection('Cabina de Combatientes','#0369a1','🦺'),newSection('Techo','#334155','🪜')];}
function migrate(){if(S.layout===2)return;for(const u of S.units){u.sections.forEach(x=>{if(x.name==='Cabina oficial a cargo')x.name='Cabina A/C';});const out=defaultSections().map(d=>u.sections.find(x=>x.name.toLowerCase()===d.name.toLowerCase())||d);const old=u.sections.filter(x=>!out.includes(x));const drop=old.filter(x=>/^persiana (izquierda|derecha)$/i.test(x.name)&&x.subs.every(b=>!b.items.length));drop.forEach(x=>mediaOf(x).forEach(dropMedia));u.sections=[...out,...old.filter(x=>!drop.includes(x))];}S.layout=2;save();}
function counts(u){let main=0,minor=0;for(const s of u.sections)for(const b of s.subs)for(const i of b.items){main++;minor+=(i.minors||[]).length;}return{main,minor,total:main+minor};}
function mediaOf(o,acc=[]){if(!o)return acc;if(o.photo)acc.push(o.photo);for(const m of o.media||[])acc.push(m.id);for(const k of['sections','subs','items','minors'])for(const c of o[k]||[])mediaOf(c,acc);return acc;}
const unitById=id=>S.units.find(u=>u.id===id);

/* ---------- Utilidades de interfaz ---------- */
let toastT=null;
function toast(msg){$('.toast')?.remove();const t=el('div',{class:'toast',role:'status',text:msg});document.body.append(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),3200);}
const stack=[];
function closeTop(){const m=stack[stack.length-1];if(m)m.close();}
addEventListener('keydown',e=>{if(e.key==='Escape')closeTop();const lb=stack[stack.length-1];if(lb&&lb.keys)lb.keys(e);});
function overlay(label,cls,build){const prev=document.activeElement;const back=el('div',{class:'overlay '+(cls||''),onclick:e=>{if(e.target===back)api.close();}});const api={close(){const i=stack.indexOf(api);if(i>=0)stack.splice(i,1);back.remove();if(prev&&prev.focus&&document.contains(prev))prev.focus();},back};const box=build(api);box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',label);back.append(box);$('#layer').append(back);stack.push(api);(box.querySelector('input,select,textarea')||box.querySelector('button'))?.focus();return api;}
function modal(title,body,{save:label='Guardar',onSave,hideSave}={}){let busy=false;return overlay(title,'',api=>{const btn=el('button',{class:'btn primary',type:'submit',text:label});return el('div',{class:'modal'},el('form',{onsubmit:async e=>{e.preventDefault();if(busy)return;busy=true;btn.disabled=true;try{const ok=await onSave?.();if(ok!==false)api.close();}catch(err){console.error(err);toast((err&&err.userMsg)||'No se pudo guardar. Probá de nuevo.');}busy=false;btn.disabled=false;}},el('header',{},el('h2',{text:title}),el('button',{class:'ico',type:'button','aria-label':'Cerrar',onclick:()=>api.close()},ico('x'))),el('div',{class:'mbody'},body),el('div',{class:'mfoot'},el('button',{class:'btn',type:'button',text:'Cancelar',onclick:()=>api.close()}),hideSave?null:btn)));});}
function confirmBox(title,msg,yes,fn){modal(title,el('p',{text:msg,style:'margin:0'}),{save:yes,onSave:()=>{fn();}});}
function iconBtn(name,label,fn){return el('button',{class:'ico',type:'button','aria-label':label,title:label,onclick:e=>{e.preventDefault();e.stopPropagation();fn();}},ico(name));}
function fld(label,id,type,val,o={}){let inp;if(type==='select')inp=el('select',{id},o.options.map(x=>el('option',{value:x,selected:x===val,text:x})));else if(type==='textarea')inp=el('textarea',{id,rows:o.rows||3,value:val||'',placeholder:o.ph||''});else inp=el('input',{id,type,value:val??'',placeholder:o.ph||'',min:o.min,inputMode:o.inputMode,autocomplete:'off'});return el('label',{class:'fld'+(o.wide?' wide':'')},el('span',{text:label}),inp);}
const val=id=>$('#'+id).value.trim();

function picker(color,emoji,{palette=PALETTE,noEmoji=false}={}){let c=color,e=emoji||'';const prev=el('div',{class:'preview'});const sw=[];const ems=[];const custom=el('input',{type:'color',id:'pk-custom','aria-label':'Otro color',value:c,oninput:ev=>{c=ev.target.value;paint();}});
const swWrap=el('div',{class:'swatches',role:'group','aria-label':'Paleta de colores'},palette.map(p=>{const b=el('button',{type:'button',class:'sw','aria-label':'Color '+p,title:p,onclick:()=>{c=p;custom.value=p;paint();}});b.style.background=p;sw.push([b,p]);return b;}),custom);
const emWrap=noEmoji?null:el('div',{class:'emojis',role:'group','aria-label':'Emoticones'},['',...EMOJIS].map(x=>{const b=el('button',{type:'button',class:'em',title:x||'Sin emoticón','aria-label':x||'Sin emoticón',onclick:()=>{e=x;paint();}},x||'∅');ems.push([b,x]);return b;}));
function paint(){sw.forEach(([b,p])=>b.setAttribute('aria-pressed',String(p.toLowerCase()===c.toLowerCase())));ems.forEach(([b,x])=>b.setAttribute('aria-pressed',String(x===e)));prev.style.setProperty('--c',c);prev.replaceChildren(el('span',{text:noEmoji?'':e}),el('span',{text:'Vista previa'}));}
paint();
return{node:el('div',{},el('span',{class:'lbl',text:'Color'}),swWrap,noEmoji?null:el('span',{class:'lbl',style:'display:block;margin-top:12px',text:'Emoticón (opcional)'}),emWrap,el('div',{style:'margin-top:12px'},prev)),color:()=>c,emoji:()=>e};}

function mediaTag(m,thumb){const u=urls.get(m.id);if(!u)return el('span',{text:'?'});return m.kind==='video'?el('video',{src:u,muted:true,preload:'metadata',playsInline:true,controls:!thumb}):el('img',{src:u,alt:'',loading:'lazy'});}
function lightbox(media,start){let i=start;return overlay('Fotos y videos','lb',api=>{const stage=el('div',{class:'stage'});const cnt=el('span');const draw=()=>{stage.replaceChildren(mediaTag(media[i],false));cnt.textContent=`${i+1} / ${media.length}`;};const go=d=>{i=(i+d+media.length)%media.length;draw();};api.keys=e=>{if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1);};draw();return el('div',{style:'display:flex;flex-direction:column;align-items:center;gap:12px'},stage,el('div',{class:'bar'},media.length>1?el('button',{class:'btn sm',type:'button',text:'Anterior',onclick:()=>go(-1)}):null,cnt,media.length>1?el('button',{class:'btn sm',type:'button',text:'Siguiente',onclick:()=>go(1)}):null,el('button',{class:'btn sm',type:'button',text:'Cerrar',onclick:()=>api.close()})));});}

/* ---------- Formularios ---------- */
function photoField(label,current,onPick,onClear){const box=el('div',{class:'uph',style:'aspect-ratio:16/9;border-radius:10px'});const paint=u=>{box.replaceChildren(u?el('img',{src:u,alt:'Vista previa'}):el('span',{text:'🚒'}));};paint(current);const inp=el('input',{type:'file',id:'photo-in',accept:'image/*',onchange:()=>{const f=inp.files[0];if(!f)return;onPick(f);paint(URL.createObjectURL(f));}});return el('div',{class:'fld wide'},el('span',{text:label}),box,el('div',{class:'row2',style:'margin-top:6px'},inp,el('button',{type:'button',class:'btn sm',text:'Quitar',onclick:()=>{onClear();inp.value='';paint(null);}})));}

function unitForm(u){const d=u||{};let file=null,cleared=false;
const body=el('div',{class:'fgrid'},
fld('Nombre de unidad','u-name','text',d.name,{wide:true,ph:'Ej.: Autobomba 1'}),
fld('Interno','u-interno','text',d.interno),fld('Patente','u-patente','text',d.patente),
fld('Marca','u-marca','text',d.marca),fld('Modelo','u-modelo','text',d.modelo),
fld('Carrozado','u-carr','text',d.carrozado),fld('Año','u-anio','number',d.anio,{min:1950,inputMode:'numeric'}),
fld('Tipo de unidad','u-tipo','select',d.tipo||'Pesada',{options:TIPOS}),fld('Estado','u-estado','select',d.estado||'Para servicio',{options:ESTADOS}),
fld('Capacidad de agua (litros)','u-agua','number',d.agua,{min:0}),fld('Capacidad de emulsor (litros)','u-emu','number',d.emulsor,{min:0}),
fld('Tipo de bomba','u-bomba','text',d.bomba,{wide:true}),
photoField('Foto de la unidad',d.photo?urls.get(d.photo):null,f=>{file=f;cleared=false;},()=>{file=null;cleared=true;}));
modal(u?'Editar unidad':'Nueva unidad',body,{onSave:async()=>{const name=val('u-name');if(!name){toast('Escribí el nombre de la unidad.');$('#u-name').focus();return false;}
let photo=d.photo||null;if(file){const id=await addMedia(await shrink(file,1400));if(photo)dropMedia(photo);photo=id;}else if(cleared){dropMedia(photo);photo=null;}
const data={name,interno:val('u-interno'),patente:val('u-patente'),marca:val('u-marca'),modelo:val('u-modelo'),carrozado:val('u-carr'),anio:val('u-anio'),tipo:val('u-tipo'),estado:val('u-estado'),agua:val('u-agua'),emulsor:val('u-emu'),bomba:val('u-bomba'),photo};
if(u)Object.assign(u,data);else{S.units.push({id:uid(),...data,sections:defaultSections()});toast('Unidad agregada.');}commit();}});}

function catForm({title,name,color,emoji,onOk,extra,withPhoto,photo}){let file=null,cleared=false;const p=picker(color,emoji);const pf=withPhoto?photoField('Imagen (opcional)',photo?urls.get(photo):null,f=>{file=f;cleared=false;},()=>{file=null;cleared=true;}):null;
modal(title,el('div',{style:'display:flex;flex-direction:column;gap:14px'},extra,fld('Nombre','cat-name','text',name),pf,p.node),{onSave:async()=>{const n=val('cat-name');if(!n){toast('Escribí un nombre.');return false;}const c=HEX.test(p.color())?p.color():'#1d4ed8';
let ph=photo||null;if(withPhoto){if(file){const id=await addMedia(await shrink(file,800));if(ph)dropMedia(ph);ph=id;}else if(cleared){dropMedia(ph);ph=null;}}
onOk(n,c,p.emoji(),ph);commit();}});}

const ORD=['Primera','Segunda','Tercera','Cuarta','Quinta','Sexta'];
function persianaForm(u){const auto=side=>{const n=u.sections.filter(s=>s.name.toLowerCase().endsWith('persiana '+side.toLowerCase())).length;return `${ORD[n]||(n+1)+'.ª'} Persiana ${side}`;};let touched=false,file=null;
const sel=fld('Lado','per-side','select','A/C',{options:['A/C','Chofer']});const p=picker(PALETTE[0],'🚒');
const pf=photoField('Imagen (opcional)',null,f=>{file=f;},()=>{file=null;});
const nameF=fld('Nombre','cat-name','text',auto('A/C'));
nameF.querySelector('input').addEventListener('input',()=>{touched=true;});
sel.querySelector('select').addEventListener('change',e=>{if(!touched)$('#cat-name').value=auto(e.target.value);});
modal('Agregar persiana',el('div',{style:'display:flex;flex-direction:column;gap:14px'},sel,nameF,pf,p.node),{onSave:async()=>{const n=val('cat-name');if(!n){toast('Escribí un nombre.');return false;}const ns=newSection(n,HEX.test(p.color())?p.color():'#1d4ed8',p.emoji());if(file)ns.photo=await addMedia(await shrink(file,800));let at=-1;u.sections.forEach((x,i)=>{if(/persiana/i.test(x.name))at=i;});if(at>=0)u.sections.splice(at+1,0,ns);else u.sections.push(ns);openSet.add(ns.id);commit();}});}

function thumbEdit(url,kind,onRemove){return el('div',{class:'mth'},kind==='video'?el('video',{src:url,muted:true,preload:'metadata'}):el('img',{src:url,alt:''}),el('button',{type:'button','aria-label':'Quitar archivo',onclick:onRemove},ico('x')));}
function itemForm({title,item,nameLabel,onOk}){const media=item?[...item.media]:[];const orig=media.map(m=>m.id);const added=[];const list=el('div',{class:'mthumbs'});
function paint(){list.replaceChildren(...media.map(m=>thumbEdit(urls.get(m.id),m.kind,()=>{media.splice(media.indexOf(m),1);paint();})),...added.map(a=>thumbEdit(a.url,a.kind,()=>{added.splice(added.indexOf(a),1);paint();})));}
const inp=el('input',{type:'file',id:'it-files',accept:'image/*,video/*',multiple:true,onchange:()=>{for(const f of inp.files){const kind=f.type.startsWith('video/')?'video':f.type.startsWith('image/')?'image':null;if(!kind)continue;if(kind==='video'&&f.size>80*1024*1024){toast(`"${f.name}" pesa más de 80 MB. Subí un video más corto.`);continue;}added.push({file:f,kind,url:URL.createObjectURL(f)});}inp.value='';paint();}});
paint();
let em=item?.emoji||'';const ems=[];const paintEm=()=>ems.forEach(([b,x])=>b.setAttribute('aria-pressed',String(x===em)));
const emBox=el('div',{class:'fld'},el('span',{text:'Emoticón (opcional, se puede combinar con fotos)'}),el('div',{class:'emojis',role:'group','aria-label':'Emoticones'},['',...EMOJIS].map(x=>{const b=el('button',{type:'button',class:'em',title:x||'Sin emoticón','aria-label':x||'Sin emoticón',onclick:()=>{em=x;paintEm();}},x||'∅');ems.push([b,x]);return b;})));paintEm();
const body=el('div',{style:'display:flex;flex-direction:column;gap:14px'},el('div',{class:'fgrid q'},fld('Cantidad','it-qty','number',item?.qty??1,{min:0,inputMode:'numeric'}),fld(nameLabel,'it-name','text',item?.name,{ph:'Ej.: llaves'})),emBox,fld('Especificaciones técnicas','it-specs','textarea',item?.specs,{rows:4,ph:'Marca, modelo, medidas, estado, vencimientos…',wide:true}),el('div',{class:'fld'},el('span',{text:'Fotos y videos'}),list,inp));
modal(title,body,{onSave:async()=>{const name=val('it-name');if(!name){toast('Escribí un nombre.');return false;}
for(const a of added){const blob=a.kind==='image'?await shrink(a.file,1600):a.file;media.push({id:await addMedia(blob),kind:a.kind});}
const keep=new Set(media.map(m=>m.id));orig.filter(id=>!keep.has(id)).forEach(dropMedia);
onOk({name,qty:Math.max(0,parseInt(val('it-qty'),10)||0),specs:$('#it-specs').value.trim(),emoji:em,media});commit();}});}

function bannerForm(){const b=S.banner;let kind=b.kind,file=null;const p=picker(b.color||'#0d2547','',{palette:BANNER_COLORS,noEmoji:true});
const colorBox=el('div',{},p.node);const photoBox=photoField('Foto de fondo',b.mediaId?urls.get(b.mediaId):null,f=>{file=f;},()=>{file=null;});
const seg=el('div',{class:'seg',role:'group','aria-label':'Tipo de fondo'});const bC=el('button',{type:'button',class:'btn',text:'Color sólido'});const bI=el('button',{type:'button',class:'btn',text:'Foto'});
const show=()=>{bC.setAttribute('aria-pressed',String(kind==='color'));bI.setAttribute('aria-pressed',String(kind==='image'));colorBox.hidden=kind!=='color';photoBox.hidden=kind!=='image';};
bC.onclick=()=>{kind='color';show();};bI.onclick=()=>{kind='image';show();};seg.append(bC,bI);show();
modal('Fondo del banner',el('div',{style:'display:flex;flex-direction:column;gap:14px'},seg,colorBox,photoBox),{onSave:async()=>{
if(kind==='image'){if(file){const id=await addMedia(await shrink(file,2000));dropMedia(b.mediaId);b.mediaId=id;}else if(!b.mediaId){toast('Elegí una foto para el fondo.');return false;}b.kind='image';}
else{dropMedia(b.mediaId);b.mediaId=null;b.kind='color';b.color=HEX.test(p.color())?p.color():'#0d2547';}commit();}});}

/* ---------- Emoticón de la barra ---------- */
const brand=()=>S.brand||(S.brand={kind:'emoji',emoji:'🚒',mediaId:null});
function paintBrand(){const b=brand();const h=$('#brandIco');h.replaceChildren();const u=b.kind==='image'&&b.mediaId&&urls.get(b.mediaId);if(u)h.append(el('img',{src:u,alt:'',class:'blogo'}));else if(b.kind==='emoji'&&b.emoji)h.append(el('span',{text:b.emoji,class:'bemo','aria-hidden':'true'}));}
function brandForm(){const b=brand();let kind=b.kind,em=b.emoji||'',file=null,cleared=false;
const seg=el('div',{class:'seg',role:'group','aria-label':'Qué mostrar'});const opts=[['emoji','Emoticón'],['image','Logo'],['none','Ninguno']];const btns=opts.map(([k,t])=>el('button',{type:'button',class:'btn',text:t,onclick:()=>{kind=k;show();}}));seg.append(...btns);
const ems=[];const emBox=el('div',{class:'emojis',role:'group','aria-label':'Emoticones'},EMOJIS.map(x=>{const e=el('button',{type:'button',class:'em',title:x,'aria-label':x,onclick:()=>{em=x;show();}},x);ems.push([e,x]);return e;}));
const photoBox=photoField('Logo del cuartel',b.mediaId?urls.get(b.mediaId):null,f=>{file=f;cleared=false;},()=>{file=null;cleared=true;});
function show(){btns.forEach((x,i)=>x.setAttribute('aria-pressed',String(opts[i][0]===kind)));ems.forEach(([e,x])=>e.setAttribute('aria-pressed',String(x===em)));emBox.hidden=kind!=='emoji';photoBox.hidden=kind!=='image';}
show();
modal('Emoticón junto a "Estación II"',el('div',{style:'display:flex;flex-direction:column;gap:14px'},seg,emBox,photoBox),{onSave:async()=>{
if(kind==='image'){if(file){const id=await addMedia(await shrink(file,256,'image/png'));dropMedia(b.mediaId);b.mediaId=id;}else if(cleared||!b.mediaId){toast('Elegí una imagen para el logo.');return false;}b.kind='image';}
else{dropMedia(b.mediaId);b.mediaId=null;b.kind=kind==='emoji'&&em?'emoji':'none';b.emoji=em;}commit();}});}
{const be=$('#brandEdit');be.append(ico('pencil'));be.addEventListener('click',brandForm);}

/* ---------- Respaldo ---------- */
const readURL=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(blob);});
function fromURL(d){const i=d.indexOf(',');const mime=d.slice(5,d.indexOf(';'));const bin=atob(d.slice(i+1));const a=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)a[k]=bin.charCodeAt(k);return new Blob([a],{type:mime});}
async function buildBackup(mode){const state=JSON.parse(JSON.stringify(S));state.brand=state.brand||brand();const media={};
if(mode!=='texto'){for(const id of allIds()){try{const u=urls.get(id);const blob=await(await fetch(u)).blob();if(mode==='fotos'&&blob.type.startsWith('video/'))continue;media[id]=await readURL(blob);}catch(e){}}}
const fx=o=>{if(Array.isArray(o)){o.forEach(fx);return;}if(o&&typeof o==='object'){for(const k of Object.keys(o)){const v=o[k];if(k==='media'&&Array.isArray(v))o[k]=v.filter(m=>media[m.id]);else if((k==='photo'||k==='mediaId')&&typeof v==='string'){if(!media[v])o[k]=null;}else fx(v);}}};fx(state);
return JSON.stringify({app:'inventario-estacion-ii',v:1,state,media});}
function fallbackBox(str){const ta=el('textarea',{readOnly:true,rows:10,value:str,id:'bk-text'});modal('Copiá el respaldo',el('div',{class:'fld'},el('span',{text:'No se pudo copiar solo. Seleccioná todo (Ctrl+A) y copiá (Ctrl+C).'}),ta),{hideSave:true});setTimeout(()=>{ta.focus();ta.select();},50);}
async function copyBackup(mode){try{toast('Preparando respaldo…');const str=await buildBackup(mode);try{await navigator.clipboard.writeText(str);toast('Copiado. Pegalo en el Bloc de notas y guardalo como respaldo.json');}catch(e){fallbackBox(str);}}catch(e){toast('No se pudo generar el respaldo.');}}
async function fileBackup(){try{toast('Preparando respaldo…');const str=await buildBackup('full');await downloads.save({filename:`inventario-estacion-ii-${new Date().toISOString().slice(0,10)}.json`,data:str});}catch(e){if(e&&e.code==='declined')return;toast('No se pudo descargar el archivo. Probá con las opciones de copiar.');}}
function backupModal(){const b=(t,fn,cls)=>el('button',{class:'btn'+(cls?' '+cls:''),type:'button',text:t,onclick:fn});
modal('Respaldo',el('div',{style:'display:flex;flex-direction:column;gap:12px'},el('p',{class:'none',style:'margin:0',text:'Guarda una copia de todo lo cargado. Para pasarla a otra página, usá Restaurar con el archivo .json.'}),
downloads?b('Descargar archivo completo (con fotos y videos)',fileBackup,'primary'):null,
b('Copiar con fotos (sin videos)',()=>copyBackup('fotos')),
b('Copiar solo datos (sin fotos ni videos)',()=>copyBackup('texto')),
el('p',{class:'none',style:'margin:0',text:'Al copiar, pegá el texto en el Bloc de notas y guardalo con el nombre respaldo.json.'})),{hideSave:true});}

function remap(o,map){if(Array.isArray(o)){o.forEach(x=>remap(x,map));return;}if(o&&typeof o==='object'){for(const k of Object.keys(o)){const v=o[k];if(k==='media'&&Array.isArray(v))o[k]=v.filter(m=>map[m.id]).map(m=>Object.assign(m,{id:map[m.id]}));else if((k==='photo'||k==='mediaId')&&typeof v==='string')o[k]=map[v]||null;else remap(v,map);}}}
function importBackup(){const inp=el('input',{type:'file',id:'imp',accept:'application/json,.json'});const body=el('div',{class:'fld'},el('span',{text:'Archivo de respaldo (.json)'}),inp,el('p',{class:'none',text:'Reemplaza todo lo que hay cargado en la página, para todos los dispositivos.'}));
modal('Restaurar respaldo',body,{save:'Restaurar',onSave:async()=>{const f=inp.files[0];if(!f){toast('Elegí un archivo.');return false;}let d;try{d=JSON.parse(await f.text());if(d.app!=='inventario-estacion-ii'||!Array.isArray(d.state?.units))throw 0;}catch(e){toast('Ese archivo no es un respaldo válido.');return false;}
const entries=Object.entries(d.media||{});const map={};let n=0,bad=0;
for(const[id,data]of entries){n++;toast(`Subiendo archivos ${n} de ${entries.length}…`);try{const blob=fromURL(data);map[id]=await upload(blob);}catch(e){bad++;}}
const old=allIds();const st=Object.assign(defaultState(),d.state);delete st.layout;remap(st,map);S=st;migrate();commit();old.forEach(dropMedia);toast(bad?`Restaurado. ${bad} archivo(s) no se pudieron subir (muy pesados).`:'Respaldo restaurado.');}});}

/* ---------- Vistas ---------- */
function commit(){save();render();}
function pill(e){return el('span',{class:'pill '+(e==='Para servicio'?'ok':'bad'),text:e});}

function unitCard(u){const c=counts(u);const url=u.photo&&urls.get(u.photo);
return el('a',{class:'ucard',href:'#unidad-'+u.id},el('div',{class:'uph'},url?el('img',{src:url,alt:'Foto de '+u.name,loading:'lazy'}):el('span',{text:'🚒','aria-hidden':'true'})),
el('div',{class:'ubody'},el('h3',{text:u.name}),el('div',{class:'row2'},el('span',{class:'chip',text:u.tipo}),pill(u.estado)),
el('div',{class:'meta'},u.interno&&el('span',{text:'Interno '+u.interno}),u.patente&&el('span',{text:u.patente}),el('span',{text:`${c.total} ${c.total===1?'material':'materiales'}`}))));}

function home(app){
const b=S.banner;const imgUrl=b.kind==='image'&&b.mediaId?urls.get(b.mediaId):null;
const ban=el('section',{class:'banner'+(imgUrl?' img':''),'aria-label':'Portada'},el('p',{class:'eyebrow',text:'Control de flota y materiales'}),el('h1',{},el('span',{text:'INVENTARIO'}),' ',el('span',{text:'ESTACIÓN II PATRICIOS'})),el('div',{class:'row'},el('button',{class:'btn primary',type:'button',onclick:()=>unitForm(null)},ico('plus'),'Nueva unidad'),el('button',{class:'btn',type:'button',onclick:bannerForm},ico('image'),'Cambiar fondo')));
ban.style.setProperty('--bc',b.color||'#0d2547');if(imgUrl)ban.style.backgroundImage=`url("${imgUrl}")`;
const tot=S.units.reduce((a,u)=>a+counts(u).total,0);const ok=S.units.filter(u=>u.estado==='Para servicio').length;
const kpis=el('section',{class:'kpis','aria-label':'Resumen'},
kpi(S.units.length,'Unidades',null,'var(--accent)'),kpi(tot,'Materiales en total','incluye materiales menores','#0e7490'),kpi(ok,'Para servicio',null,'var(--ok)'),kpi(S.units.length-ok,'Fuera de servicio',null,'var(--bad)'));
const gridWrap=el('div');const draw=()=>{const t=q.toLowerCase();const list=S.units.filter(u=>(!fEstado||u.estado===fEstado)&&(!t||[u.name,u.interno,u.patente,u.marca,u.modelo,u.tipo].join(' ').toLowerCase().includes(t)));
gridWrap.replaceChildren(S.units.length?(list.length?el('div',{class:'grid-units'},list.map(unitCard)):el('div',{class:'empty',text:'Ninguna unidad coincide con el filtro.'})):el('div',{class:'empty'},el('p',{text:'Todavía no hay unidades cargadas.',style:'margin:0 0 12px'}),el('button',{class:'btn primary',type:'button',onclick:()=>unitForm(null)},ico('plus'),'Cargar la primera unidad')));};
const search=el('input',{type:'search',id:'f-q',placeholder:'Buscar unidad, interno o patente','aria-label':'Buscar',value:q,oninput:e=>{q=e.target.value;draw();}});
const est=el('select',{id:'f-est','aria-label':'Filtrar por estado',onchange:e=>{fEstado=e.target.value;draw();}},el('option',{value:'',text:'Todos los estados'}),ESTADOS.map(x=>el('option',{value:x,text:x,selected:x===fEstado})));
const tools=el('div',{class:'tools'},search,est,el('button',{class:'btn sm',type:'button',onclick:backupModal},ico('save'),'Respaldo'),el('button',{class:'btn sm',type:'button',onclick:importBackup},ico('up'),'Restaurar'));
draw();
app.append(...(loadErr?[el('div',{class:'warn',role:'alert',text:'No se pudo cargar el inventario. Revisá la conexión (o que config.js y el SQL estén cargados) y recargá la página.'})]:[]),ban,kpis,el('div',{class:'sechead'},el('h2',{text:'Flota de unidades'}),tools),gridWrap,el('p',{class:'foot',text:'Los datos se guardan en línea y se actualizan solos en todos los dispositivos.'}));}
function kpi(n,l,s,c){const k=el('div',{class:'kpi'},el('div',{class:'n',text:String(n)}),el('div',{class:'l',text:l}),s&&el('div',{class:'s',text:s}));k.style.setProperty('--k',c);return k;}

function detail(app,u){
const c=counts(u);const url=u.photo&&urls.get(u.photo);
const dd=(t,v)=>v?el('div',{},el('dt',{text:t}),el('dd',{text:v})):null;
const head=el('section',{class:'uhead'},el('div',{class:'uph'},url?el('img',{src:url,alt:'Foto de '+u.name}):el('span',{text:'🚒','aria-hidden':'true'})),
el('div',{},el('div',{class:'row2'},el('span',{class:'chip',text:u.tipo}),pill(u.estado)),el('h1',{text:u.name}),
el('dl',{class:'dl'},dd('Interno',u.interno),dd('Patente',u.patente),dd('Marca',u.marca),dd('Modelo',u.modelo),dd('Carrozado',u.carrozado),dd('Año',u.anio),dd('Capacidad de agua',u.agua&&u.agua+' L'),dd('Capacidad de emulsor',u.emulsor&&u.emulsor+' L'),dd('Tipo de bomba',u.bomba)),
el('div',{class:'row2'},el('button',{class:'btn sm',type:'button',onclick:()=>unitForm(u)},ico('pencil'),'Editar'),
el('button',{class:'btn sm',type:'button',onclick:()=>{u.estado=u.estado==='Para servicio'?'Fuera de servicio':'Para servicio';commit();}},u.estado==='Para servicio'?'Pasar a fuera de servicio':'Pasar a para servicio'),
el('button',{class:'btn sm danger',type:'button',onclick:()=>confirmBox('Eliminar unidad',`Se borra "${u.name}" con todo su inventario, fotos y videos. No se puede deshacer.`,'Eliminar',()=>{mediaOf(u).forEach(dropMedia);S.units=S.units.filter(x=>x.id!==u.id);location.hash='';commit();})},ico('trash'),'Eliminar'))));
const toolbar=el('div',{class:'sechead'},el('div',{},el('h2',{text:'Inventario'}),el('span',{class:'none',text:`${c.main} materiales principales y ${c.minor} menores`})),el('div',{class:'tools'},el('button',{class:'btn sm primary',type:'button',onclick:()=>persianaForm(u)},ico('plus'),'Agregar persiana'),el('button',{class:'btn sm',type:'button',onclick:()=>catForm({title:'Nueva categoría',name:'',color:PALETTE[Math.floor(Math.random()*PALETTE.length)],emoji:'',withPhoto:true,onOk:(n,col,em,ph)=>{const s=newSection(n,col,em);s.photo=ph;u.sections.push(s);openSet.add(s.id);}})},ico('plus'),'Agregar categoría')));
app.append(el('a',{class:'back',href:'#'},ico('left'),'Flota de unidades'),head,toolbar,...u.sections.map(s=>secEl(u,s)),el('div',{style:'height:48px'}));}

function secEl(u,s){const idx=u.sections.indexOf(s);const mv=(name,label,dir)=>{const b=iconBtn(name,label,()=>{const i=u.sections.indexOf(s),j=i+dir;if(j<0||j>=u.sections.length)return;[u.sections[i],u.sections[j]]=[u.sections[j],u.sections[i]];commit();});b.disabled=idx+dir<0||idx+dir>=u.sections.length;return b;};const n=s.subs.reduce((a,b)=>a+b.items.length+b.items.reduce((x,i)=>x+(i.minors||[]).length,0),0);
const d=el('details',{class:'sec',open:openSet.has(s.id),ontoggle:e=>{if(e.target!==d)return;d.open?openSet.add(s.id):openSet.delete(s.id);}});d.style.setProperty('--c',s.color);
d.append(el('summary',{},el('span',{class:'emo',text:s.emoji||'','aria-hidden':'true'}),s.photo&&urls.get(s.photo)?el('button',{class:'sph',type:'button','aria-label':'Ver imagen de '+s.name,onclick:e=>{e.preventDefault();e.stopPropagation();lightbox([{id:s.photo,kind:'image'}],0);}},el('img',{src:urls.get(s.photo),alt:''})):null,el('span',{class:'ttl',text:s.name}),el('span',{class:'cnt',text:`${n} ${n===1?'material':'materiales'}`}),el('span',{class:'acts'},
mv('chevup','Subir categoría',-1),mv('chevdown','Bajar categoría',1),iconBtn('pencil','Editar categoría',()=>catForm({title:'Editar categoría',name:s.name,color:s.color,emoji:s.emoji,withPhoto:true,photo:s.photo,onOk:(nm,c,e,ph)=>{s.name=nm;s.color=c;s.emoji=e;s.photo=ph;}})),
iconBtn('trash','Quitar categoría',()=>confirmBox('Quitar categoría',`Se borra "${s.name}" con todo lo que tiene cargado.`,'Quitar',()=>{mediaOf(s).forEach(dropMedia);u.sections=u.sections.filter(x=>x!==s);commit();})))),
el('div',{class:'secbody'},s.subs.map(b=>subEl(u,b,s)),el('div',{},el('button',{class:'btn sm',type:'button',onclick:()=>catForm({title:'Nueva subcategoría',name:'',color:PALETTE[Math.floor(Math.random()*PALETTE.length)],emoji:'',withPhoto:true,onOk:(nm,c,e,ph)=>{s.subs.push({id:uid(),key:'otro',name:nm,emoji:e,color:c,photo:ph,items:[]});}})},ico('plus'),'Agregar subcategoría'))));return d;}

function subEl(u,b,s){const n=b.items.length+b.items.reduce((x,i)=>x+(i.minors||[]).length,0);const lbl={materiales:'material',caja:'caja',bolsa:'bolsa'}[b.key]||'material';
const d=el('details',{class:'sub',open:!closedSub.has(b.id),ontoggle:e=>{if(e.target!==d)return;d.open?closedSub.delete(b.id):closedSub.add(b.id);}});d.style.setProperty('--c',b.color);
d.append(el('summary',{},el('span',{class:'emo',text:b.emoji||'','aria-hidden':'true'}),b.photo&&urls.get(b.photo)?el('button',{class:'sph',type:'button','aria-label':'Ver imagen de '+b.name,onclick:e=>{e.preventDefault();e.stopPropagation();lightbox([{id:b.photo,kind:'image'}],0);}},el('img',{src:urls.get(b.photo),alt:''})):null,el('span',{class:'ttl',text:b.name}),el('span',{class:'cnt',text:String(n)}),el('span',{class:'acts'},iconBtn('pencil','Editar subcategoría',()=>catForm({title:'Editar subcategoría',name:b.name,color:b.color,emoji:b.emoji,withPhoto:true,photo:b.photo,onOk:(nm,c,e,ph)=>{b.name=nm;b.color=c;b.emoji=e;b.photo=ph;}})),b.key==='otro'?iconBtn('trash','Quitar subcategoría',()=>confirmBox('Quitar subcategoría',`Se borra "${b.name}" con todo lo que tiene cargado.`,'Quitar',()=>{mediaOf(b).forEach(dropMedia);s.subs=s.subs.filter(x=>x!==b);commit();})):null)),
el('div',{class:'subbody'},b.items.length?b.items.map(i=>itemEl(b,i,null)):el('p',{class:'none',text:'Todavía no hay nada cargado.'}),
el('div',{},el('button',{class:'btn sm',type:'button',onclick:()=>itemForm({title:'Agregar '+lbl,nameLabel:'Nombre',onOk:data=>b.items.push({id:uid(),minors:[],...data})})},ico('plus'),'Agregar '+lbl))));return d;}

function itemEl(b,item,parent){const list=parent?parent.minors:b.items;const m=item.media;
const th=m.length?el('button',{class:'thumb',type:'button','aria-label':'Ver fotos y videos de '+item.name,onclick:()=>lightbox(m,0)},mediaTag(m[0],true),m.length>1&&el('span',{class:'badge',text:'+'+(m.length-1)}),m[0].kind==='video'&&el('span',{class:'play'},ico('play'))):el('div',{class:'thumb empty','aria-hidden':'true',style:item.emoji?'font-size:1.7rem':null},item.emoji?item.emoji:ico('camera'));
const acts=el('div',{class:'acts'},
!parent&&b.key!=='materiales'?el('button',{class:'btn sm',type:'button',onclick:()=>itemForm({title:`Agregar material menor a "${item.name}"`,nameLabel:'Material menor',onOk:data=>item.minors.push({id:uid(),...data})})},ico('plus'),'Material menor'):null,
iconBtn('pencil','Editar '+item.name,()=>itemForm({title:'Editar',item,nameLabel:parent?'Material menor':'Nombre',onOk:data=>Object.assign(item,data)})),
iconBtn('trash','Quitar '+item.name,()=>confirmBox('Quitar',`Se borra "${item.name}"${item.minors?.length?' y sus materiales menores':''}.`,'Quitar',()=>{mediaOf(item).forEach(dropMedia);list.splice(list.indexOf(item),1);commit();})));
const row=el('div',{class:'item'+(parent?' minor':'')},th,el('div',{},el('div',{class:'iname'},el('span',{class:'qty',text:String(item.qty)}),el('strong',{text:(item.emoji&&m.length?item.emoji+' ':'')+item.name})),item.specs?el('p',{class:'specs',text:item.specs}):null),acts);
if(parent||!item.minors?.length)return row;
return el('div',{},row,el('div',{class:'minors',role:'group','aria-label':'Materiales menores de '+item.name},item.minors.map(x=>itemEl(b,x,item))));}

function render(){const y=scrollY;const app=$('#app');app.replaceChildren();document.body.classList.toggle('ro',!canEdit);paintBrand();const h=location.hash;
if(h.startsWith('#unidad-')){const u=unitById(h.slice(8));if(u){document.title=u.name+' · Inventario Estación II';detail(app,u);scrollTo(0,y);return;}}
document.title='Inventario Estación II Patricios';home(app);scrollTo(0,y);}
let lastHash=location.hash;
addEventListener('hashchange',()=>{if(location.hash!==lastHash){lastHash=location.hash;render();scrollTo(0,0);}});

/* ---------- Tema ---------- */
const sys=matchMedia('(prefers-color-scheme: dark)');
const cur=()=>document.documentElement.dataset.theme||(sys.matches?'dark':'light');
function paintTheme(){const d=cur()==='dark';$('#themeIco').replaceChildren(ico(d?'sun':'moon'));$('#themeTxt').textContent=d?'Modo claro':'Modo oscuro';}
try{const t=localStorage.getItem('inv-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;}catch(e){}
$('#themeBtn').addEventListener('click',()=>{const n=cur()==='dark'?'light':'dark';document.documentElement.dataset.theme=n;try{localStorage.setItem('inv-theme',n);}catch(e){}paintTheme();});
sys.addEventListener?.('change',paintTheme);
paintTheme();

/* ---------- Inicio ---------- */
(async()=>{
downloads={save:async({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=filename;document.body.append(a);a.click();a.remove();}};
$('#editBtn').addEventListener('click',()=>{if(canEdit)lock();else loginForm();});
render();
if(sb){try{const{data}=await sb.auth.getSession();if(data&&data.session){canEdit=true;}}catch(e){}}
await pull(true);paintEdit();if(canEdit)render();
})();
})();
