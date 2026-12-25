{
const C=window.JARS,$=i=>document.getElementById(i),NAME=C.names,other=w=>w==='j'?'n':'j';
const PAPER=['apricot','rose','mint','sky','lilac'],SHAPE=['heart','star','letter','flower'];
let B,me=null,Y=0,sel=0,jar='n',editing=false,busy=false,skew=null;
let slots=new Map(),texts=new Map(),room=new Map(),ready=false,unsub=[],openWatch=null,seen=null,news='',fresh=new Set();
let drafts={};try{drafts=JSON.parse(localStorage.getItem('jars-drafts')||'{}')}catch{}
const keepDrafts=()=>{try{localStorage.setItem('jars-drafts',JSON.stringify(drafts))}catch{}};

/* ---------- time ---------- */
const now=()=>skew?new Date(skew.getTime()):new Date();
const homeYear=()=>Math.max(C.firstYear,now().getFullYear());
// The jars open at 00:00 on 31 December, Istanbul time (firestore.rules uses the same moment).
const canOpen=()=>now().getTime()>=Date.UTC(Y,11,30,21);
const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5;
const daysTo=d=>Math.round(day(d)-day(now()));
// Weeks run in sevens from 1 January; the 52nd also takes 31 December.
const curWeek=()=>{const d=now();return d.getFullYear()<Y?(C.startEarly?0:-1):d.getFullYear()>Y?51:Math.min(51,Math.floor((day(d)-day(new Date(Y,0,1)))/7))};
const fmt=d=>d.toLocaleDateString('en-US',{day:'numeric',month:'short'});
const span=w=>fmt(new Date(Y,0,1+w*7))+' to '+fmt(w===51?new Date(Y,11,31):new Date(Y,0,7+w*7));
const pl=(n,w)=>n+' '+w+(n===1?'':'s');
const id=(w,from,to)=>'w'+String(w+1).padStart(2,'0')+'-'+from+'-'+to;
const parse=k=>({w:+k.slice(1,3)-1,from:k[4],to:k[6]});
const own=(o,k)=>o.includes(k)?k:o[0];
const icon=s=>`<img alt="" src="art/note-${own(SHAPE,s.shape)}-${own(PAPER,s.paper)}.webp">`;
const btn=(t,f,soft)=>{const b=document.createElement('button');b.type='button';b.textContent=t;if(soft)b.className='soft';b.onclick=f;return b};
const say=(t,b)=>{$('msg').textContent=t;if(b)$('msg').append(' ',b)};

/* ---------- controls ---------- */
$('papers').insertAdjacentHTML('beforeend',PAPER.map((p,i)=>`<label><input type="radio" name="paper" id="p-${p}" value="${p}" aria-label="${p}"${i===1?' checked':''}><img alt="" src="art/dab-${p}.webp"></label>`).join(''));
$('shapes').insertAdjacentHTML('beforeend',SHAPE.map((s,i)=>`<label><input type="radio" name="shape" id="s-${s}" value="${s}" aria-label="${s}"${i?'':' checked'}><img alt=""></label>`).join(''));
const pick=n=>document.querySelector(`input[name=${n}]:checked`).value;
const tint=()=>{const p=pick('paper');SHAPE.forEach(s=>$('s-'+s).nextElementSibling.src=`art/note-${s}-${p}.webp`);$('note').style.backgroundImage=`url(art/card-${p}.webp)`};
$('papers').onchange=tint;tint();

/* ---------- jars ---------- */
const hash=s=>{let h=7;for(const c of s)h=(h*31+c.charCodeAt(0))>>>0;return h};
function drawJar(q){
  const L=[...slots.entries()].filter(([k])=>k[6]===q).sort((a,b)=>a[0]<b[0]?-1:1),rows=Math.ceil(L.length/8),st=Math.min(17,150/Math.max(1,rows-1));
  $('side-'+q).querySelector('.bits').innerHTML=L.map(([k,s],i)=>{const h=hash(k),r=Math.floor(i/8),c=i%8,x=38+c*21.8+(r%2)*7+(h%9-4),y=253-r*st+(h>>4)%7-3-(c===0||c===7?5:0);
    return `<span style="left:${x/2.6}%;top:${y/3}%;rotate:${(h>>7)%80-40}deg"><span class="bit${fresh.has(k)?' drop':''}" style="--i:${i};--x:${(h%300)-150}%">${icon(s)}</span></span>`}).join('');
  const J=document.querySelector(`[data-jar=${q}]`);J.setAttribute('aria-label',`${NAME[q]}’s jar, ${pl(L.length,'note')}`);
}
function tossed(keys){
  const js=new Set(keys.map(k=>k[6]));fresh=new Set(keys);js.forEach(q=>{drawJar(q);$('side-'+q).classList.add('peek','hop')});
  setTimeout(()=>{fresh.clear();js.forEach(q=>$('side-'+q).classList.remove('peek','hop'))},2000);
}
document.querySelectorAll('.jar').forEach(b=>b.onclick=()=>{const s=b.parentElement;s.classList.remove('wig');void s.offsetWidth;s.classList.add('wig');if(curWeek()>=0){setJar(b.dataset.jar)}});

/* ---------- words ---------- */
const jarName=q=>q===me?'your jar':NAME[q]+'’s jar';
const here=w=>{const p=room.get(w);return!!p&&p.at>Date.now()-95000};
const reading=w=>here(w)&&room.get(w).reading;
function bubble(){
  const c=curWeek(),p=NAME[other(me)];let t;
  if(!ready)t='Fetching our jars…';
  else if(canOpen()&&reading(other(me)))t=`${p} is waiting to read with you!`;
  else if(news)t=news;
  else if(c<0)t=`${pl(daysTo(new Date(Y,0,1)),'day')} until our jars open!`;
  else if(canOpen())t='It’s time to open our jars!';
  else{const a=slots.has(id(c,me,me)),b=slots.has(id(c,me,other(me)));
    t=a&&b?`Both notes are in! ${pl(daysTo(new Date(Y,11,31)),'day')} until we read them.`:a?`Now a little note for ${p}’s jar?`:b?'Now one for your own jar?':now().getFullYear()<Y?`Our jars are open! A first note for yours, and one for ${p}’s?`:`This week: a note for your jar, and one for ${p}’s.`}
  $('bubble').textContent=t;
  $('presence').textContent=here(other(me))?`${p} is here right now`:'';
}
function panel(){
  const c=curWeek(),k=id(sel,me,jar),s=slots.get(k),act=$('act');act.replaceChildren();
  $('write').classList.toggle('j',jar==='j');
  const op=canOpen()&&slots.size>0;$('openBox').hidden=!op;$('openSub').textContent=`${pl(slots.size,'note')} are waiting. Open them at the same time as ${NAME[other(me)]} and you’ll see each one together.`;
  document.querySelector('.tabs').hidden=c<0;
  for(const q of['j','n']){$('tab-'+q).textContent=q===me?'For my jar':`For ${NAME[q]}’s jar`;$('tab-'+q).setAttribute('aria-selected',q===jar)}
  let form=false,h,t;
  if(c<0){h='Our jars open on January 1st';t='Every week, each of us adds one note to our own jar and one to the other’s. On December 31st we read them all together.'}
  else{
    t=(sel===c&&now().getFullYear()===Y?'This week':'Week '+(sel+1))+', '+span(sel);
    if(s&&!editing){h=`Your note is in ${jarName(jar)}`;act.append(btn('Unfold to edit',edit,1),btn('Take it out',takeOut,1))}
    else{form=ready;h=jar===me?'One beautiful thing':`Something for ${NAME[jar]}`}
  }
  $('head').textContent=h;$('sub').textContent=t;$('form').hidden=!form;
  $('note').placeholder=jar===me?'One beautiful thing that happened…':`A thank you, a memory, a tiny love note for ${NAME[jar]}…`;
  $('save').textContent=editing?'Fold it back up':`Drop it in ${jarName(jar)}`;$('cancel').hidden=!editing;$('save').disabled=busy;
  if(form&&!editing&&document.activeElement!==$('note'))$('note').value=drafts[Y+k]||'';
}
function weeks(){
  const c=curWeek(),mine=[...slots.keys()].filter(k=>k[4]===me).length;
  $('ys').textContent=c<0?'52 little spaces, all waiting for us.':`You’ve written ${pl(mine,'note')} so far. Tap a past week to catch up.`;
  $('weeks').innerHTML=Array.from({length:52},(_,w)=>{
    const g=[['j','j'],['n','n'],['n','j'],['j','n']].map(([f,t])=>slots.get(id(w,f,t))),n=g.filter(Boolean).length;
    return `<button data-w="${w}" class="${n?'':'e'}" aria-label="Week ${w+1}, ${span(w)}, ${pl(n,'note')}" aria-pressed="${w===sel&&c>=0}"${w>c?' disabled':''}>${n?g.map(s=>s?icon(s):'<i></i>').join(''):w+1}</button>`}).join('');
  const ys=[];for(let y=C.firstYear;y<=homeYear();y++)if(y!==Y)ys.push(y);
  $('years').replaceChildren(...ys.map(y=>btn(y+' jars',()=>openYear(y),1)));
}
function all(){if(!me)return;for(const q of['j','n']){drawJar(q);document.querySelector(`[data-jar=${q}] .tag`).textContent=NAME[q]+'’s jar'}bubble();panel();weeks()}

/* ---------- writing ---------- */
function setJar(q){if(q===jar)return;editing=false;jar=q;$('note').blur();say('');panel()}
document.querySelector('.tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(b)setJar(b.dataset.tab)};
function edit(){const k=id(sel,me,jar),s=slots.get(k);editing=true;$('p-'+own(PAPER,s.paper)).checked=true;$('s-'+own(SHAPE,s.shape)).checked=true;tint();panel();$('note').value=String(texts.get(k)?.text??'');$('note').focus()}
$('cancel').onclick=()=>{editing=false;$('note').blur();panel()};
$('weeks').onclick=e=>{const b=e.target.closest('button');if(!b)return;editing=false;say('');sel=+b.dataset.w;panel();weeks();$('write').scrollIntoView({behavior:'smooth'})};
$('note').oninput=()=>{if(editing)return;drafts[Y+id(sel,me,jar)]=$('note').value;keepDrafts()};
// Offline, Firestore queues the write and only answers later, so don't wait for ever.
const settle=p=>Promise.race([p.then(()=>'ok'),new Promise(r=>setTimeout(r,7000,'queued'))]);
$('form').onsubmit=async e=>{
  e.preventDefault();if(busy)return;const text=$('note').value.trim();if(!text){say('Write a little something first.');$('note').focus();return}
  const k=id(sel,me,jar),q=jar,y=Y,was=slots.get(k);busy=true;$('save').disabled=true;say('');
  try{
    const r=await settle(B.save(y,k,{from:me,to:q,week:sel+1,paper:pick('paper'),shape:pick('shape'),at:was?.at||Date.now()},text));
    delete drafts[y+k];keepDrafts();editing=false;$('note').value='';$('note').blur();
    say(r==='queued'?'You seem to be offline. Your note is kept on this device and goes in when you’re back online.':was?'Folded back up.':`Safe in ${jarName(q)}.`);
    if(!was)document.querySelector('.stage').scrollIntoView({behavior:'smooth',block:'end'});
  }catch{say('That didn’t save. Your words are still here, so try again in a moment.')}
  busy=false;$('save').disabled=false;panel();bubble();
};
async function takeOut(){
  const k=id(sel,me,jar),s=slots.get(k),t=texts.get(k)?.text;if(busy||!s||t===undefined)return;busy=true;
  try{await settle(B.remove(Y,k));say('Note taken out.',btn('Undo',async()=>{try{await settle(B.save(Y,k,s,t));say('Back in the jar.')}catch{say('That didn’t work. Try once more.')}},1))}catch{say('That didn’t work. Try once more.')}
  busy=false;panel();
}

/* ---------- live data ---------- */
const seenKey=()=>`jars-seen-${me}-${Y}`;
function gotSlots(m,cached){
  const first=!ready,old=slots;slots=m;if(cached&&!m.size&&first)return;ready=true;
  if(seen===null){seen=0;try{seen=+localStorage.getItem(seenKey())||0}catch{}}
  const p=other(me),n=NAME[p],added=[...m.keys()].filter(k=>!old.has(k));
  const theirs=[...m.entries()].filter(([k,s])=>k[4]===p&&s.at>seen);
  const nu=first?theirs.map(([k])=>k):added;
  const inMine=theirs.filter(([k])=>k[6]===me).length;
  if(theirs.length){
    news=first?(inMine?`While you were away, ${n} put ${inMine===1?'a note':inMine+' notes'} in your jar!`:`${n} added ${theirs.length===1?'a note':theirs.length+' notes'} while you were away.`):(inMine?`${n} just put a note in your jar!`:`${n} just added a note to ${n}’s jar!`);
    seen=Math.max(...theirs.map(([,s])=>s.at));try{localStorage.setItem(seenKey(),seen)}catch{}
    clearTimeout(gotSlots.t);gotSlots.t=setTimeout(()=>{news='';bubble()},60000);
  }else if(added.some(k=>k[4]===me)&&!first)news='';
  all();if(nu.length&&nu.length<30)tossed(nu);
  if($('read').open)show();
}
const failed=e=>{ready||($('bubble').textContent=e?.code==='permission-denied'?'The jars are locked. Check the rules and e-mails in the setup guide.':'Can’t reach the jars right now. Check your connection and reload.')};
function openYear(y){
  unsub.forEach(f=>f());unsub=[];Y=y;slots=new Map();texts=new Map();room=new Map();ready=false;seen=null;news='';editing=false;
  sel=Math.max(0,curWeek());all();
  unsub.push(B.watch(y,'slots',gotSlots,failed),B.watch(y,'room',m=>{room=m;bubble();onRoom()},()=>{}));
  watchTexts();beat();
}
function watchTexts(){openWatch=canOpen();const f=B.watch(Y,'texts',m=>{texts=m;if($('read').open)show()},()=>{openWatch=null},openWatch?null:me);unsub.push(f)}

/* ---------- being here ---------- */
let amReading=false;
const beat=()=>{if(me&&Y&&document.visibilityState==='visible')B.room(Y,me,{at:Date.now(),reading:amReading}).catch(()=>{})};
const leave=()=>{if(me&&Y)B.room(Y,me,{at:0,reading:false}).catch(()=>{})};
setInterval(beat,40000);
document.addEventListener('visibilitychange',()=>document.visibilityState==='visible'?beat():leave());addEventListener('pagehide',leave);
let today='';
setInterval(()=>{if(!me)return;bubble();if($('read').open)onRoom();if(canOpen()!==openWatch)watchTexts();const t=now().toDateString();if(t!==today){const c=today;today=t;if(c&&!editing&&!$('note').value){if(homeYear()!==Y)openYear(homeYear());else{sel=Math.max(0,curWeek());all()}}}},8000);

/* ---------- reading together ---------- */
let cur=null,inCards=false,lastHeart=0,shown='';
const pages=()=>[...slots.keys()].filter(k=>texts.has(k)).sort().concat('end');
const face=w=>`<span class="face"><img alt="" src="art/${w==='j'?'bunny':'mouse'}.webp"></span>`;
$('openBtn').onclick=()=>{
  document.querySelector('.stage').scrollIntoView({behavior:'smooth',block:'center'});
  setTimeout(()=>['j','n'].forEach(q=>$('side-'+q).classList.add('burst')),500);
  setTimeout(()=>{amReading=true;inCards=false;cur=null;shown='';lastHeart=room.get('heart')?.t||0;beat();$('read').showModal();onRoom()},2300);
};
function onRoom(){
  if(!$('read').open||!amReading)return;
  const p=other(me),both=reading(p),r=room.get('read'),h=room.get('heart');
  $('f-'+me).classList.remove('away');$('f-'+p).classList.toggle('away',!both);
  $('together').textContent=both?'Together':`Waiting for ${NAME[p]}`;
  if(h&&h.t>lastHeart){lastHeart=h.t;if(h.by!==me)hearts()}
  if(r&&r.by!==me&&inCards&&r.id!==cur)cur=r.id;
  if(both&&!inCards){$('lt').textContent=`${NAME[p]} is here!`;$('lp').textContent='Here we go…';$('alone').hidden=true;onRoom.t??=setTimeout(begin,1500)}
  else if(!inCards){$('lt').textContent=`Waiting for ${NAME[p]}`;$('lp').textContent=`Ask ${NAME[p]} to press “Open the jars” too. You’ll turn the notes together, wherever you both are.`;$('alone').hidden=false;$('alone').textContent=`Start without ${NAME[p]}`}
  show();
}
function begin(){onRoom.t=null;if(!$('read').open||inCards)return;inCards=true;const r=room.get('read'),P=pages();cur=r&&P.includes(r.id)&&r.id!=='end'?r.id:P[0];if(!r||r.id!==cur)turn(cur);else show()}
$('alone').onclick=begin;
function show(){
  $('lobby').hidden=inCards;$('card').hidden=$('nav').hidden=$('pos').hidden=!inCards;if(!inCards)return;
  const P=pages();let i=P.indexOf(cur);if(i<0){i=0;cur=P[0]}
  $('prev').disabled=!i;$('next').disabled=cur==='end';$('pos').textContent=cur==='end'?'The end':`${i+1} of ${P.length-1}`;
  const sig=cur+(texts.get(cur)?.text||'');if(sig===shown)return;shown=sig;
  const d=document.createElement('div');d.className='sheet in';
  if(cur==='end'){
    d.style.backgroundImage='url(art/card-rose.webp)';d.innerHTML=`<p></p><span class="from">${face('j')}${face('n')}</span><span class="row"></span>`;
    d.querySelector('p').textContent=`That was our ${Y}: ${pl(P.length-1,'little note')}, two jars, us.`;
    const cp=btn('Copy all our notes',async()=>{try{await navigator.clipboard.writeText(P.slice(0,-1).map(k=>{const q=parse(k);return `Week ${q.w+1}, ${NAME[q.to]}’s jar, from ${NAME[q.from]}:\n${texts.get(k).text}`}).join('\n\n'));cp.textContent='Copied'}catch{cp.textContent='Couldn’t copy here'}},1);
    d.lastChild.append(cp,btn('Read again',()=>turn(P[0]),1));
  }else{
    const q=parse(cur),s=slots.get(cur);d.style.backgroundImage=`url(art/card-${own(PAPER,s.paper)}.webp)`;
    d.innerHTML=`<small></small><p></p><span class="from">${face(q.from)}<span></span>${icon(s)}</span>`;
    d.querySelector('small').textContent=`Week ${q.w+1}, ${span(q.w)}, ${NAME[q.to]}’s jar`;
    d.querySelector('p').textContent=texts.get(cur).text;d.querySelector('.from>span:nth-child(2)').textContent=q.from===q.to?'from '+NAME[q.from]:`${NAME[q.from]} to ${NAME[q.to]}`;
  }
  $('card').replaceChildren(d);$('card').scrollTop=0;
}
function turn(k){cur=k;show();B.room(Y,'read',{id:k,by:me,t:Date.now()}).catch(()=>{})}
const go=d=>{const P=pages(),i=P.indexOf(cur)+d;if(inCards&&P[i])turn(P[i])};
$('prev').onclick=()=>go(-1);$('next').onclick=()=>go(1);
$('read').onkeydown=e=>{const d={ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();go(d)}};
let sx=null,sy=0;$('card').addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY},{passive:true});
$('card').addEventListener('touchend',e=>{if(sx===null)return;const t=e.changedTouches[0],x=t.clientX-sx;if(Math.abs(x)>60&&Math.abs(x)>2*Math.abs(t.clientY-sy))go(x<0?1:-1);sx=null});
function hearts(){for(let i=0;i<7;i++){const m=document.createElement('img');m.alt='';m.className='float';m.src=`art/note-heart-${PAPER[(i*3+1)%5]}.webp`;m.style.left=12+Math.random()*70+'%';m.style.setProperty('--x',Math.random()*80-40+'px');m.style.setProperty('--r',Math.random()*80-40+'deg');m.style.animationDelay=i*90+'ms';$('read').append(m);setTimeout(()=>m.remove(),3400)}}
$('heart').onclick=()=>{hearts();B.room(Y,'heart',{by:me,t:Date.now()}).catch(()=>{})};
$('close').onclick=()=>$('read').close();
$('read').onclose=()=>{amReading=false;inCards=false;clearTimeout(onRoom.t);onRoom.t=null;beat();['j','n'].forEach(q=>$('side-'+q).classList.remove('burst'))};

/* ---------- coming in ---------- */
let who=null;
document.querySelectorAll('[data-who]').forEach(b=>{b.querySelector('b').textContent=NAME[b.dataset.who];b.onclick=()=>{who=b.dataset.who;if(B.demo){B.signIn(who);return}document.querySelectorAll('[data-who]').forEach(x=>x.setAttribute('aria-pressed',x===b));$('email').value=C.emails[who];$('pwForm').hidden=false;$('loginMsg').textContent='';$('pw').value='';$('pw').focus()}});
$('pwForm').onsubmit=async e=>{
  e.preventDefault();$('pwGo').disabled=true;$('loginMsg').textContent='';
  try{await B.signIn(who,$('pw').value);$('pw').value=''}
  catch(x){$('loginMsg').textContent=/network/.test(x.code)?'No connection. Try again in a moment.':/too-many/.test(x.code)?'Too many tries. Wait a few minutes.':/credential|password|user-not/.test(x.code)?'That password didn’t match.':'Something in the setup isn’t right yet ('+(x.code||'error')+').'}
  $('pwGo').disabled=false;
};
$('out').onclick=async()=>{leave();unsub.forEach(f=>f());unsub=[];await B.signOut()};

/* ---------- demo only (no Firebase in config.js) ---------- */
function demoBar(){
  const S=[['First snow, and the whole street was ours.','Thank you for the soup when I was ill.','A stranger said my coat was wonderful.','You sang in the car and thought I wasn’t listening.'],['Finally finished that book.','Your laugh on the phone fixed my whole week.','Found a tiny bakery by getting lost.','You kept the last piece of cake for me.']];
  const fill=upto=>{const o=[];for(let w=0;w<upto;w++)for(const[f,t]of[['j','j'],['n','n'],['j','n'],['n','j']]){const k=id(w,f,t),h=hash(k+'x');if(h%5===0)continue;o.push([k,{from:f,to:t,week:w+1,paper:PAPER[h%5],shape:SHAPE[(h>>9)%4],at:1},S[f==='j'?0:1][(f===t?0:1)+2*(w%2)]])}return o};
  const at=(d,n)=>()=>{skew=d;if($('read').open)$('read').close();B.fill(C.firstYear,fill(n));openYear(homeYear())};
  const r=document.createElement('div');r.className='row';r.append(btn('Today',at(null,0),1),btn('In June',at(new Date(2027,5,16,12),23),1),btn('December 31st',at(new Date(2027,11,31,12),52),1));
  // Nobody else is in the demo, so the other one “arrives” by itself.
  $('openBtn').addEventListener('click',()=>setTimeout(()=>{if($('read').open&&!inCards)B.room(Y,other(me),{at:Date.now()+36e5,reading:true})},5000));
  $('demo').replaceChildren('Demo with sample notes. See it:',r);$('demo').hidden=false;
}

(async()=>{
  try{B=C.firebase.apiKey?await firebaseBackend(C):demoBackend()}
  catch{$('login').hidden=false;$('loginMsg').textContent='Couldn’t load the app. Check your connection and reload.';return}
  if(B.demo)demoBar();
  B.onUser(w=>{me=w;$('login').hidden=!!w;$('app').hidden=!w;if(!w){Y=0;return}jar=w;today=now().toDateString();openYear(homeYear());scrollTo(0,0)});
  if('serviceWorker'in navigator&&!B.demo)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
}
