/* Two back ends with the same five calls: Firebase for real use, a local one for the demo. */
{
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('load '+src));document.head.append(s)});

window.firebaseBackend=async cfg=>{
  for(const n of['app','auth','firestore'])await load(`vendor/firebase-${n}-compat.js`);
  firebase.initializeApp(cfg.firebase);
  const auth=firebase.auth(),db=firebase.firestore();
  await db.enablePersistence({synchronizeTabs:true}).catch(()=>{});
  const year=y=>db.collection('years').doc(String(y));
  const whoIs=u=>u?Object.keys(cfg.emails).find(k=>cfg.emails[k].toLowerCase()===(u.email||'').toLowerCase())||null:null;
  return{
    demo:false,
    onUser:cb=>auth.onAuthStateChanged(u=>cb(whoIs(u))),
    signIn:(who,pw)=>auth.signInWithEmailAndPassword(cfg.emails[who],pw),
    signOut:()=>auth.signOut(),
    // Before the opening day the rules only hand you texts you wrote yourself.
    watch(y,kind,cb,err,mine){let q=year(y).collection(kind);if(mine)q=q.where('from','==',mine);return q.onSnapshot(s=>cb(new Map(s.docs.map(d=>[d.id,d.data()])),s.metadata.fromCache),err)},
    save(y,id,slot,text){const b=db.batch();b.set(year(y).collection('slots').doc(id),slot);b.set(year(y).collection('texts').doc(id),{from:slot.from,text});return b.commit()},
    remove(y,id){const b=db.batch();b.delete(year(y).collection('slots').doc(id));b.delete(year(y).collection('texts').doc(id));return b.commit()},
    room:(y,id,v)=>year(y).collection('room').doc(id).set(v)
  };
};

window.demoBackend=()=>{
  let mem={};const KEY='jars-demo',subs=new Set();let who=null,userCb;
  const read=()=>{try{const s=localStorage.getItem(KEY);if(s)mem=JSON.parse(s)}catch{}return mem};
  const poke=()=>subs.forEach(f=>f());
  const write=f=>{const d=read();f(d);mem=d;try{localStorage.setItem(KEY,JSON.stringify(d))}catch{}setTimeout(poke)};
  addEventListener('storage',e=>{if(e.key===KEY)poke()});
  const at=(d,y,k)=>((d[y]??={})[k]??={});
  return{
    demo:true,
    onUser(cb){userCb=cb;let w=null;try{w=sessionStorage.getItem('jars-who')}catch{}who=w;setTimeout(()=>cb(who))},
    async signIn(w){who=w;try{sessionStorage.setItem('jars-who',w)}catch{}userCb(w)},
    async signOut(){who=null;try{sessionStorage.removeItem('jars-who')}catch{}userCb(null)},
    watch(y,kind,cb,err,mine){let last='';const f=()=>{const e=Object.entries(at(read(),y,kind)).filter(([,v])=>!mine||v.from===mine),j=JSON.stringify(e);if(j!==last){last=j;cb(new Map(JSON.parse(j)),false)}};subs.add(f);setTimeout(f);return()=>subs.delete(f)},
    async save(y,id,slot,text){write(d=>{at(d,y,'slots')[id]=slot;at(d,y,'texts')[id]={from:slot.from,text}})},
    async remove(y,id){write(d=>{delete at(d,y,'slots')[id];delete at(d,y,'texts')[id]})},
    async room(y,id,v){write(d=>{at(d,y,'room')[id]=v})},
    fill(y,notes){write(d=>{d[y]={slots:{},texts:{},room:{}};for(const[id,s,t]of notes){d[y].slots[id]=s;d[y].texts[id]={from:s.from,text:t}}})}
  };
};
}
