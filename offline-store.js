// PVGR Production Hub: fully local Firebase-compatible adapter. No network calls.
const KEY='pvgr.productionhub.v1', AUTH='pvgr.productionhub.auth';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{settings:{},staff:{},production:{},users:{}}}catch{return {settings:{},staff:{},production:{},users:{}}}};
let db=read(), listeners=new Set();
const persist=()=>{localStorage.setItem(KEY,JSON.stringify(db)); for(const fn of listeners) fn()};
const ref=(kind,path,id)=>({kind,path,id});
export const cfg={};
export function initializeApp(config={},name='default'){return {name};}
export function getAuth(app){return {app};}
export const F={
 doc:(_db,c,id)=>ref('doc',c,id), collection:(_db,c)=>ref('collection',c),
 query:(r,...filters)=>({...r,filters}), where:(field,op,value)=>({field,op,value}),
 setDoc:async(r,data,opts={})=>{const bucket=db[r.path]||(db[r.path]={});bucket[r.id]={...(opts.merge?bucket[r.id]||{}:{}),...structuredClone(data)};persist()},
 getDoc:async r=>{const x=db[r.path]?.[r.id];return {exists:()=>!!x,data:()=>x?structuredClone(x):undefined}},
 onSnapshot:(r,cb)=>{const emit=()=>{if(r.kind==='doc'){const x=db[r.path]?.[r.id];cb({exists:()=>!!x,data:()=>x?structuredClone(x):undefined})}else{let a=Object.values(db[r.path]||{});for(const f of r.filters||[])a=a.filter(x=>f.op==='=='?x[f.field]===f.value:true);cb({docs:a.map(x=>({data:()=>structuredClone(x)}))})}};const fn=()=>emit();listeners.add(fn);emit();return()=>listeners.delete(fn)},
 writeBatch:()=>{const ops=[];return {set:(r,x,opts)=>ops.push([r,x,opts]),commit:async()=>{for(const [r,x,o] of ops){const b=db[r.path]||(db[r.path]={});b[r.id]={...(o?.merge?b[r.id]||{}:{}),...structuredClone(x)}}persist()}}},
 initializeFirestore:()=>({}), persistentLocalCache:()=>({}),persistentMultipleTabManager:()=>({})
};
const seed=()=>{db=read();db.users ||= {};if(!Object.keys(db.users).length)db.users['local-admin']={uid:'local-admin',role:'admin',email:'admin@pvgr.local',password:'PVGR@12345'};persist()};
seed();let current=localStorage.getItem(AUTH)||'';const authListeners=new Set();const notify=()=>authListeners.forEach(f=>f(current?{uid:current,email:db.users[current]?.email||''}:null));
export const A={getAuth,
 onAuthStateChanged:(_a,fn)=>{authListeners.add(fn);setTimeout(()=>fn(current?{uid:current,email:db.users[current]?.email||''}:null),0);return()=>authListeners.delete(fn)},
 signInWithEmailAndPassword:async(_a,email,password)=>{const u=Object.values(db.users).find(x=>(x.email||'').toLowerCase()===String(email).toLowerCase()&&x.password===password);if(!u)throw Error('Invalid local login');current=u.uid;localStorage.setItem(AUTH,current);notify();return {user:{uid:u.uid,email:u.email}}},
 createUserWithEmailAndPassword:async(_a,email,password)=>{if(Object.values(db.users).some(x=>x.email===email))throw Error('Email already exists');const uid='u-'+crypto.randomUUID();db.users[uid]={uid,email,password,role:'staff'};persist();return {user:{uid,email}}},
 signOut:async()=>{current='';localStorage.removeItem(AUTH);notify()}
};
