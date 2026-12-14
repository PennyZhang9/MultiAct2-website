'use strict';

const {records, skills, vocab} = window.MULTIACT;
const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const names = {ACT:'Activity', SUB:'Sub-activity', EVT:'Sound event'};
const paths = {
  down:'M12 4v16m-7-7 7 7 7-7', up:'M12 20V4m-7 7 7-7 7 7',
  external:'M5 19 19 5M6 5h13v13', chevron:'m6 9 6 6 6-6',
  database:'M3 6a9 3.5 0 1 0 18 0a9 3.5 0 1 0-18 0v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0',
  wave:'M2 10v4m4-8v12m4-15v18m4-13v8m4-11v14m4-10v6',
  tapes:'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm1 14 2-4h10l2 4M9 10a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0Zm9 0a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0ZM9 10h6',
  layers:'m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5',
  pulse:'M1.5 12H6l3-9 5 18 3-9h5.5', play:'M7 4.8Q7 3.7 8 4.3L20 11.3Q21 12 20 12.7L8 19.7Q7 20.3 7 19.2Z',
  pause:'M6.5 5h3v14h-3zm8 0h3v14h-3z', menu:'M4 6h16M4 12h16M4 18h16',close:'m6 6 12 12M6 18 18 6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  book:'M3 4h6q3 0 3 3 0-3 3-3h6v15h-6q-3 0-3 2 0-2-3-2H3ZM12 7v14',
  bounds:'M7 4H3v16h4M17 4h4v16h-4M6 12h12m-3-3 3 3-3 3M9 9l-3 3 3 3',
  map:'M3 4h7v6H3zM14 14h7v6h-7zM6 10v7h8M10 7h8v3',check:'M20 12a9 9 0 1 1-6-8.5M8 11l4 4 9-10',
  revise:'M4 10a8 8 0 1 1 1 6M4 4v6h6'
};
paths.levels=paths.layers;
function icon(name){
  return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="'+(['pause','play'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
function glyph(name){return '<i data-icon="'+name+'">'+icon(name)+'</i>'}
function esc(s){return String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))}
function human(s){return s.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())}
function clock(t){
  t=Math.max(0, Math.floor(t));
  return [Math.floor(t/60),t%60].map(n=>String(n).padStart(2,'0')).join(':');
}
function pressed(el,value){el.setAttribute('aria-pressed',String(value))}
function matchText(str, query){
  const normal = s=>s.toLowerCase().replace(/[ _–-]/g,'');
  return normal(str).includes(normal(query.trim()));
}
all('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
function menu(open){
  $('sections').classList.toggle('open',open);
  $('menu').setAttribute('aria-expanded',String(open));
  $('menu').setAttribute('aria-label',open?'Close navigation':'Open navigation');
  $('menu').innerHTML=glyph(open?'close':'menu');
}
$('menu').onclick=()=>menu(!$('sections').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#menu') && $('sections').classList.contains('open')) menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape' && $('sections').classList.contains('open')){menu(false);$('menu').focus()}});
const nav=all('nav a');
function activeSection(){
  const last=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-3;
  const active=last ? nav.at(-1) : nav.filter(a=>$(a.hash.slice(1)).getBoundingClientRect().top<window.innerHeight*.28).at(-1) || nav[0];
  for(const a of nav){
    if(a===active) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',activeSection,{passive:true});

const state={rec:null, rows:[], selected:null, page:0, speed:1, pending:null};
const audio=$('audio');
const sliders=all('.seek'), plays=all('.play'), times=all('.current');
const scenes=['cooking','carpentry','household'];
const cues={
  cooking:[['Rattle','E_6',10],['Frying sizzle','E_27',27],['Scraping','E_11',46]],
  carpentry:[['Sanding','E_9',10],['Object impact','E_1',33],['Wiping','E_7',49]],
  household:[['Water flow','E_22',9],['Scrubbing','E_55',33],['Water flow','E_22',50]]
};
$('scenes').innerHTML=scenes.map(scene=>{
  const rec=records.find(r=>r.scene===scene);
  return '<button class="scene" data-scene="'+scene+'"><img src="assets/'+scene+'.jpg" alt="">'+human(scene)+'</button>';
}).join('');
function setupCanvas(el,w,h){
  const ratio=Math.min(3,Math.max(2,window.devicePixelRatio || 1));
  const width=Math.round(el.clientWidth*ratio), height=Math.round(el.clientHeight*ratio);
  if(!width || !height)return null;
  if(el.width!==width || el.height!==height){el.width=width;el.height=height}
  const ctx=el.getContext('2d');
  ctx.setTransform(width/w,0,0,height/h,0,0);
  ctx.clearRect(0,0,w,h);
  return ctx;
}
// Project the smoothed frequency bands of a real excerpt into a perspective view.
// The same projection anchors the event markers to the time axis.
function landscape(){
  const canvas=$('spectrum'), ctx=setupCanvas(canvas,660,325);
  if(!ctx)return;
  const bands=state.rec.spectrum;
  const point=(time,depth)=>{
    const index=Math.round(time*300), band=Math.round(depth*63);
    const energy=bands[band][index]/255;
    const taper=Math.sin(Math.PI*time)**.65;
    const envelope=Math.sin(Math.PI*(depth*.91+.04))**.68;
    const h=(energy*182+15)*taper*envelope;
    return [86+time*548-depth*65, 141+depth*159-time*32-h];
  };
  const ink=ctx.createLinearGradient(15,0,647,0);
  for(const [offset,color] of [[0,'#88a4ff'],[.22,'#3975fc'],[.54,'#174fed'],[.83,'#6749fc'],[1,'#9f99fa']])ink.addColorStop(offset,color);
  ctx.lineJoin='round';ctx.lineCap='round';
  for(let b=0;b<bands.length;b++){
    const d=b/(bands.length-1);
    ctx.beginPath();
    for(let i=0;i<=300;i++){
      const [x,y]=point(i/300,d);
      if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.strokeStyle=ink;ctx.lineWidth=1.43;
    ctx.globalAlpha=.52+.48*Math.sin(d*Math.PI);
    ctx.stroke();
    ctx.lineTo(634-d*65,320);ctx.lineTo(86-d*65,320);ctx.closePath();
    ctx.fillStyle='#ffffff';ctx.globalAlpha=.23;ctx.fill();
  }
  ctx.globalAlpha=1;
  canvas.setAttribute('aria-label',human(state.rec.scene)+' excerpt. Each line shows the smoothed audio energy in one frequency band over 60 seconds.');
  const offsets=[13,4,12];
  $('pins').innerHTML=cues[state.rec.scene].map(([label,id,t],i)=>{
    let [x,y]=point(t/60,.4);
    const yTop=Math.min(...bands.map((_,j)=>point(t/60,j/63)[1]));
    const top=Math.max(10,Math.min(offsets[i]*3.25,yTop-28));
    y=Math.max(yTop+9,top+22);
    return '<button class="pin" style="--x:'+x/6.6+'%;--y:'+top/3.25+'%;--drop:'+Math.round((y-top)*canvas.clientHeight/325)+'px" data-at="'+t+'" data-class="'+id+'" title="Seek to '+clock(t)+' in excerpt" aria-label="'+label+', seek to '+clock(t)+'">'+label+'</button>';
  }).join('');
}
function waveform(progress){
  const el=$('wave'),w=el.clientWidth,h=el.clientHeight;
  const ctx=setupCanvas(el,w,h);
  if(!ctx)return;
  const values=state.rec.wave;
  const n=Math.min(Math.floor(w/3.3),values.length);
  ctx.lineWidth=Math.min(2.8,w/n*.64);ctx.lineCap='round';
  for(let i=0;i<n;i++){
    const a=Math.floor(i*values.length/n), b=Math.floor((i+1)*values.length/n);
    const amp=Math.max(...values.slice(a,b))*(h-5)/2;
    const x=(i+.5)*w/n;
    ctx.beginPath();ctx.moveTo(x,h/2-amp);ctx.lineTo(x,h/2+amp);
    ctx.strokeStyle=i/n<progress?'#2149e7':'#a1b6f8';ctx.stroke();
  }
  ctx.fillStyle='#2349e1';ctx.fillRect(Math.min(w-2,progress*w),1,2,h-2);
}
function sync(){
  const sec=state.pending ?? Math.min(60,audio.ended?60:audio.currentTime || 0);
  for(const el of sliders){
    el.value=sec;el.style.setProperty('--progress',sec/60*100+'%');
    el.setAttribute('aria-valuetext',clock(sec)+' of 01:00');
  }
  times.forEach(el=>el.textContent=clock(sec));
  $('timeline').style.setProperty('--position', sec/60*100+'%');
  waveform(sec/60);
  const labels=state.rows.filter(r=>r.level!=='ACT'&&r.start<=sec&&r.end>sec);
  const stage=labels.find(r=>r.level==='SUB')?.label || 'No stage marked';
  const events=labels.filter(r=>r.level==='EVT').map(r=>r.label);
  const text=clock(sec)+'  ·  '+stage+'  ·  '+(events.join(' + ')||'No event marked');
  if($('now').textContent!==text)$('now').textContent=text;
}
function playState(){
  const paused=audio.paused || audio.ended;
  $('now').hidden=paused;
  $('timelineHint').hidden=!paused;
  for(const el of plays){
    el.innerHTML=glyph(paused?'play':'pause');
    el.title=(paused?'Play':'Pause')+' '+state.rec.scene+' excerpt';
    el.setAttribute('aria-label',el.title);
  }
}
function seek(t){
  const target=Math.min(60,Math.max(0,t));
  if(!audio.readyState)state.pending=target;
  else {state.pending=null;audio.currentTime=target}
  sync();
}
audio.addEventListener('loadedmetadata',()=>{if(state.pending!==null)seek(state.pending)});
async function toggle(){
  if(!audio.paused){audio.pause();return}
  if(audio.ended||audio.currentTime>=59.99)seek(0);
  try{await audio.play();$('error').hidden=true}
  catch(e){
    if(e.name!=='AbortError'){
      $('error').textContent='Could not play the excerpt. Check that the local data file is intact.';
      $('error').hidden=false;
    }
  }
}
plays.forEach(el=>el.onclick=toggle);
sliders.forEach(el=>el.oninput=()=>seek(el.valueAsNumber));
for(const event of ['timeupdate','loadedmetadata','seeked','ended'])audio.addEventListener(event,sync);
for(const event of ['play','pause','ended'])audio.addEventListener(event,playState);
$('speed').onclick=()=>{
  const rates=[.75,1,1.25,1.5,2];
  state.speed=rates[(rates.indexOf(state.speed)+1)%rates.length];
  audio.playbackRate=state.speed;
  $('speed').textContent=state.speed+'×';$('speed').setAttribute('aria-label','Playback speed, '+state.speed+' times');
};
$('pins').onclick=e=>{
  const pin=e.target.closest('[data-at]');
  if(!pin)return;
  const t=Number(pin.dataset.at);
  const row=state.rows.find(r=>r.id===pin.dataset.class&&r.start<=t&&r.end>t);
  if(row)choose(row.key,false);
  seek(t);
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause()});

const displayNames={
  A_13:'Cook a stir-fry or skillet dish',A_21:'Clean the kitchen',A_7:'Sand a wood product',
  S_39:'Pan-cook food',S_4:'Hand-sand wood',E_11:'Utensil–container scraping',E_1:'Rigid object impact'
};
function rowsFor(record){
  const data=record.data;
  function row(level,item,field,index){
    return {key:level+index,level,start:item.start_s,end:item.end_s,id:item[field+'_class_id'],label:displayNames[item[field+'_class_id']]||human(item[field+'_class'])};
  }
  return [row('ACT',data.activity_instance,'primary',0),
          ...data.subactivities.map((s,i)=>row('SUB',s,'subactivity',i)),
          ...data.events.map((e,i)=>row('EVT',e,'event',i))];
}
function drawTimeline(){
  const ticks=Array.from({length:7},(_,i)=>'<span style="left:'+i/6*100+'%">'+clock(i*10)+'</span>').join('');
  let html='<div class="axis"><span>Time</span><div class="ticks">'+ticks+'</div></div>';
  for(const [level,name] of Object.entries(names)){
    const ends=[];
    const rows=state.rows.filter(r=>r.level===level).sort((a,b)=>a.start-b.start || b.end-a.end);
    const bars=rows.map(r=>{
      const {start:s,end:e}=r;
      let lane=ends.findIndex(t=>t<=s);
      if(lane===-1)lane=ends.length;
      ends[lane]=e;
      const x=s*100/60, width=(e-s)*100/60;
      const shortLabel=r.label;
      const title=esc(r.label+' · '+r.id+' · '+r.start+'–'+r.end+' s');
      return '<button class="bar '+(width<3?'bare':'')+'" style="--left:'+x+'%;--width:'+width+'%;--lane:'+lane+'" data-row="'+r.key+'" aria-label="'+title+'" title="'+title+'">'+(width>7?'<span>'+esc(shortLabel)+'</span>':'')+'</button>';
    }).join('');
    html+='<div class="track '+level+'"><div class="trackLabel" title="'+name+'"><i></i><span>'+name+'</span><small>'+level+'</small></div><div class="rails" style="--rows:'+Math.max(1,ends.length)+'">'+bars+'<i class="cursor"></i></div></div>';
  }
  $('timeline').innerHTML=html;
  fitBars();
}
// Short bars keep an accessible full name and a clickable detail view.
const concise={
  S_33:'Transfer', S_39:'Pan-cook', S_34:'Season', S_4:'Sand', S_1:'Handle',
  S_16:'Clean', S_53:'Wipe', S_23:'Wash dishes', E_1:'Impact', E_11:'Scraping',
  E_27:'Sizzle', E_22:'Water flow', E_55:'Scrubbing', E_7:'Wiping',
  E_9:'Sanding', E_6:'Rattle'
};
function fitBars(){
  const spans=all('.bar span');
  for(const span of spans){
    const r=state.rows.find(r=>r.key===span.parentNode.dataset.row);
    span.textContent=r.label;
    span.dataset.id=r.id;
  }
  for(const length of ['short','id','none']){
    const clipped=spans.filter(span=>span.scrollWidth>span.clientWidth);
    if(!clipped.length)break;
    for(const span of clipped){
      const id=span.dataset.id;
      span.textContent=length==='short'?(concise[id]||id):length==='id'?id:'';
    }
  }
}
function showSelection(){
  const r=state.selected;
  $('detail').innerHTML='<span class="tag '+r.level+'">'+r.level+'</span><strong>'+esc(r.label)+'</strong><span class="classid">'+r.id+'</span><span class="times">'+r.start+'–'+r.end+' s</span>';
  all('[data-row]').forEach(b=>pressed(b,b.dataset.row===r.key));
}
function choose(key,move=true){
  const r=state.rows.find(row=>row.key===key);
  if(!r)return;
  state.selected=r;
  if(move)seek(r.start);
  showSelection();
}
function table(){
  const found=state.rows.filter(r=>(!$('level').value || r.level===$('level').value) && matchText(r.label+' '+r.id,$('filter').value)).sort((a,b)=>a.start-b.start);
  const size=10, pages=Math.ceil(found.length/size);
  state.page=Math.max(0,Math.min(state.page,pages-1));
  $('count').textContent=String(found.length);
  $('rows').innerHTML=found.slice(state.page*size,(state.page+1)*size).map(r=>
    '<tr><td><span class="tag '+r.level+'">'+r.level+'</span></td><td><button data-row="'+r.key+'" aria-pressed="'+(r===state.selected)+'">'+esc(r.label)+'</button><span class="classid">'+r.id+'</span></td><td>'+r.start+'</td><td>'+r.end+'</td></tr>'
  ).join('')||'<tr><td colspan="4">No intervals match this search.</td></tr>';
  $('pages').innerHTML=pages>1?'<button data-page="-1" '+(state.page===0?'disabled':'')+'>Previous</button><span>'+(state.page+1)+' / '+pages+'</span><button data-page="1" '+(state.page===pages-1?'disabled':'')+'>Next</button>':'';
}
function loadRecord(scene){
  if(state.rec?.scene===scene)return;
  const rec=records.find(r=>r.scene===scene);
  audio.pause();
  state.rec=rec;state.rows=rowsFor(rec);
  state.selected=state.rows.find(r=>r.id===cues[scene][1][1]) || state.rows[0];
  state.page=0;state.pending=null;
  if(!rec.url){
    const bytes=Uint8Array.from(atob(rec.audio),ch=>ch.charCodeAt(0));
    rec.url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));
  }
  audio.src=rec.url;audio.load();
  audio.defaultPlaybackRate=state.speed;audio.playbackRate=state.speed;
  $('recordTitle').textContent=state.rows[0].label;
  $('metadata').textContent=rec.data.source_dataset+' · Training set · 60 s excerpt';
  $('recID').textContent=rec.data.video_id;
  $('error').hidden=true;
  $('filter').value='';$('level').value='';
  $('listen').value=scene;
  all('.scene').forEach(el=>pressed(el,el.dataset.scene===scene));
  drawTimeline();showSelection();table();sync();landscape();playState();
}
$('listen').onchange=e=>loadRecord(e.target.value);
all('.scene').forEach(el=>el.onclick=()=>loadRecord(el.dataset.scene));
for(const key of ['timeline','rows'])$(key).onclick=e=>{
  const button=e.target.closest('[data-row]');if(button)choose(button.dataset.row);
};
$('pages').onclick=e=>{
  const button=e.target.closest('[data-page]');if(button){state.page+=Number(button.dataset.page);table()}
};
$('level').onchange=$('filter').oninput=()=>{state.page=0;table()};
loadRecord('cooking');
new ResizeObserver(()=>{landscape();sync();activeSection()}).observe($('relief'));
new ResizeObserver(()=>{sync();fitBars()}).observe($('envelope'));
document.fonts.ready.then(fitBars);
activeSection();

function coverage(byScene){
  const values=byScene?[['Carpentry',110,25.18],['Cooking',150,37.24],['Household',146,37.60]]:[['Train',266,74.46],['Validation',56,10.54],['Test',84,15.03]];
  pressed($('byScene'),byScene);pressed($('bySplit'),!byScene);
  $('coverage').innerHTML=values.map(([label,n,h])=>'<div class="distribution"><strong>'+label+'</strong><span>'+n+' recordings</span><b>'+h.toFixed(2)+' h</b><div class="meter"><i style="width:'+h/100.03*100+'%"></i></div></div>').join('');
}
$('byScene').onclick=()=>coverage(true);$('bySplit').onclick=()=>coverage(false);
coverage(true);
function modal(title,html){
  $('modalTitle').textContent=title;
  $('modalBody').innerHTML=html;
  $('dialog').showModal();$('dialog').scrollTop=0;
}
$('close').onclick=()=>$('dialog').close();
$('dialog').onclick=e=>{
  if(e.target!==$('dialog'))return;
  const r=$('dialog').getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close();
};
$('vocab').onclick=()=>{
  modal('Class vocabulary','<div class="tools"><label class="search">'+glyph('search')+'<input type="search" id="classSearch" aria-label="Search class names or IDs" placeholder="Search class names or IDs"></label><select id="classLevel" aria-label="Class level"><option value="">All levels</option><option>ACT</option><option>SUB</option><option>EVT</option></select></div><output id="nClasses"></output><div id="classes"></div>');
  const filter=()=>{
    const rows=Object.entries(vocab).flatMap(([level,list])=>list.filter(([id,name])=>
      (!$('classLevel').value||level===$('classLevel').value) && matchText(id+' '+name,$('classSearch').value)
    ).map(([id,name])=>'<div class="classrow"><span class="tag '+level+'">'+id+'</span><span>'+esc(human(name))+'</span></div>'));
    $('nClasses').textContent=rows.length+' of 167 classes';
    $('classes').innerHTML=rows.join('')||'<p>No matching classes.</p>';
    $('classes').scrollTop=0;
  };
  $('classLevel').onchange=$('classSearch').oninput=filter;filter();$('classSearch').focus();
};
$('skillList').innerHTML=skills.map(s=>'<button class="skill" data-skill="'+s.slug+'">'+glyph(s.icon)+'<strong>'+esc(s.name)+'</strong><span>'+esc(s.blurb)+'</span>'+glyph('external')+'</button>').join('');
all('.skill').forEach(button=>button.onclick=()=>{
  const s=skills.find(item=>item.slug===button.dataset.skill);
  const url = 'https://github.com/PennyZhang9/MultiAct2/blob/main/skills/'+encodeURIComponent(s.slug)+'/SKILL.md';
  modal(s.name, `<p>${esc(s.blurb)}</p>
    <h4>When to use it</h4><p>${esc(s.when)}</p>
    <h4>What it returns</h4><p>${esc(s.output)}</p>
    <h4>Example</h4><p>${esc(s.example)}</p>
    <div class="skillActions">
      <button id="jump" class="link">Inspect ${esc(s.scene)} example ${glyph('down')}</button>
      <a class="link" href="${url}" target="_blank" rel="noopener noreferrer">View full skill on GitHub ${glyph('external')}</a>
    </div>`);
  $('jump').onclick=()=>{
    $('dialog').close();loadRecord(s.scene);
    const row=state.rows.find(r=>r.id===s.match);
    if(row)choose(row.key);
    location.hash='explorer';
    $('explorer').scrollIntoView();
    $('explorer').querySelector('.play').focus({preventScroll:true});
  };
});
