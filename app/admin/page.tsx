'use client'
import {useState,useEffect,useRef} from 'react'
import {Plus,ChevronRight,X,ShoppingBag} from 'lucide-react'
import {circleFit,featured,saveProduct,initial,renameGroup,type Item,type Data} from '../data'
const api='/api/catalog'
const icons=initial.groups.map(()=>ShoppingBag)
function Media({src,item,play=false}:{src?:string,item:Item,play?:boolean}){
 if(!src){const Icon=icons[initial.groups.indexOf(item.group)]||ShoppingBag;return <div className="placeholder"><Icon size={70} strokeWidth={1}/><span>Photo on request</span></div>}
 if(src.startsWith('sample')){let index=Number(src.slice(6)),n=index>=20?index-20:index>=4?index-4:index,side=index>=20?3:index>=4?4:2;return <div role="img" aria-label={item.name+' illustration'} className="sample" style={{backgroundImage:'url(/'+(side===4?'range':side===3?'events':'bags')+'.webp)',backgroundSize:(100*side)+'% '+(100*side)+'%',backgroundPosition:(n%side)*100/(side-1)+'% '+Math.floor(n/side)*100/(side-1)+'%'}}/>}
 const url=api+'?studio&media='+src
 return src.endsWith('mp4')?<video src={url} controls={play} muted={!play} playsInline preload="metadata"/>:<img src={url} alt={item.name} onLoad={e=>{
  const img=e.currentTarget
  if(img.parentElement?.classList.contains('heroDisc'))
   img.style.setProperty('--fit',circleFit(img.naturalWidth,img.naturalHeight))
 }}/>
}
async function request(query:string,body?:Blob|string){
 const r=await fetch(api+query,{method:'POST',headers:{'x-nq':'1'},body})
 if(!r.ok){
  const error=(await r.json().catch(()=>null) as {error?:unknown}|null)?.error
  if(typeof error==='string'&&/^[A-Z0-9_]{1,60}$/.test(error))throw Error('Server configuration or connection issue ('+error+').')
  if(query==='?login'){
   if(r.status===401)throw Error('Sign-in failed. Check the email, password and email confirmation in Supabase.')
   if(r.status===403)throw Error('Access denied. Check the site origin and ADMIN_USER_ID.')
   if(r.status===429)throw Error('Too many attempts. Wait before signing in again.')
   throw Error('Login service unavailable (HTTP '+r.status+').')
  }
  throw Error(r.status===401||r.status===403?'Please sign in again.':r.status===409?'Catalogue changed. Reload before editing.':r.status===400?'Check names, unique codes and media count.':r.status===413?'Upload too large.':r.status===415?'Unsupported media format.':'Could not save (HTTP '+r.status+').')
 }
 return r.json() as Promise<{revision:number,id:string}>
}
async function prepare(f:File){
 if(f.type==='video/mp4'){if(f.size>12582912)throw Error('MP4 must be under 12 MB');return f}
 if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>20971520)throw Error('Choose JPG, PNG or WebP under 20 MB.')
 const b=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(b.width,b.height))
 c.width=Math.max(1,Math.round(b.width*scale));c.height=Math.max(1,Math.round(b.height*scale));c.getContext('2d')!.drawImage(b,0,0,c.width,c.height);b.close()
 return new Promise<Blob>((ok,no)=>c.toBlob(x=>x?ok(x):no(Error('Could not process image')),'image/webp',.88))
}

export default function Admin(){
 const [status,auth]=useState({admin:false,revision:0})
 const [view,show]=useState('loading'),[data,set]=useState<Data>(initial)
 const [settings,configure]=useState(initial),[draft,edit]=useState<Item|null>(null)
 const [busy,wait]=useState(false),[error,fail]=useState('')
 const [newGroup,newName]=useState(''),[adminGroup,scope]=useState('All'),[term,find]=useState('')
 const dlg=useRef<HTMLDialogElement>(null),order=useRef(0)
 useEffect(()=>{
  const controller=new AbortController()
  function restore(e:PageTransitionEvent){if(e.persisted)location.reload()}
  window.addEventListener('pageshow',restore)
  fetch(api+'?studio',{cache:'no-store',signal:controller.signal}).then(async r=>{
   if(!r.ok)throw Error('Catalogue unavailable. Reload to retry.')
   const result=await r.json() as {admin:boolean,revision:number,data:Data}
   if(controller.signal.aborted)return
   if(result.admin){set(result.data);auth({admin:true,revision:result.revision})}
   show('admin')
  }).catch(e=>{if(!controller.signal.aborted){fail(e.message);show('admin')}})
  return ()=>{controller.abort();window.removeEventListener('pageshow',restore)}
 },[])
 useEffect(()=>{dlg.current?.showModal();if(dlg.current)dlg.current.scrollTop=0},[view])
 async function work(fn:()=>Promise<void>){wait(true);fail('');try{await fn()}catch(e){fail(String(e))}finally{wait(false)}}
 async function publish(next:Data){
 const r=await request('',JSON.stringify({data:next,revision:status.revision}));scope('All');find('');set(next);auth({...status,revision:r.revision});show('admin')
 }
 const [position,setPosition]=useState(1)
 const slides=featured(data.items)
 const otherSlides=slides.filter(item=>item.id!==draft?.id)
 function form(p:Item){
  const index=slides.findIndex(item=>item.id===p.id)
  setPosition(index<0?slides.length+1:index+1)
  fail('')
  edit({...p})
  show('edit')
 }
 function reorder(a:number,b:number){if(!draft||b<0||b>=draft.media.length)return;const media=draft.media.slice();media.splice(b,0,media.splice(a,1)[0]);edit({...draft,media})}

 return <dialog ref={dlg} aria-label="Catalogue studio" onCancel={e=>{e.preventDefault();if(!busy)location.assign('/')}}><div className="inside">
 <button disabled={busy} className="close" aria-label="Return to catalogue" onClick={()=>location.assign('/')}><X/></button>
 {view==='loading'&&<p>Opening studio…</p>}
 {error&&<p role="alert">{error}</p>}
 {view==='admin'&&<><h3>Catalogue studio</h3>{status.admin?<><div className="line"><button className="btn red" onClick={()=>form({name:'',id:crypto.randomUUID(),group:adminGroup==='All'?data.groups[0]:adminGroup,media:[],code:'',stock:'Check availability',visible:true,feature:false,info:''})}><Plus/>New product</button><button onClick={()=>{configure(data);newName('');show('settings')}}>Categories & banner</button><button onClick={()=>work(async()=>{await request('?logout');location.replace('/')})}>Sign out</button></div>
 <input type="search" placeholder="Find product or code" value={term} onChange={e=>find(e.target.value)}/><select aria-label="Filter admin products" value={adminGroup} onChange={e=>scope(e.target.value)}>{['All',...data.groups].map(g=><option key={g}>{g}</option>)}</select>
 {data.items.filter(p=>(adminGroup==='All'||adminGroup===p.group)&&(p.name+p.code).toLowerCase().includes(term.toLowerCase())).map(p=><button className="entry" key={p.id} onClick={()=>form(p)}><small>{p.code}</small>{p.name} {!p.visible?' · Hidden':p.feature?' ★':''}<ChevronRight/></button>)}</>:<form method="post" onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);work(async()=>{await request('?login',JSON.stringify(Object.fromEntries(form)));location.replace('/admin')})}}><label>Email<input type="email" name="email" autoComplete="username" required/></label><label>Password<input type="password" name="password" autoComplete="current-password" required/></label><button disabled={busy} className="btn dark">Admin login</button></form>}</>}
 {view==='settings'&&<><h3>Homepage & groups</h3>Headline<input value={settings.title} onChange={e=>configure({...settings,title:e.target.value})}/>Introduction<textarea value={settings.intro} onChange={e=>configure({...settings,intro:e.target.value})}/><h3>Categories</h3>
 <p>Rename a category to update its products. Move products before removing their category.</p>
 {settings.groups.map((g,i)=>{const n=settings.items.filter(p=>p.group===g).length;return <div key={i} className="groupRow"><input aria-label={'Category '+(i+1)} value={g} onChange={e=>{const value=e.target.value;if(settings.groups.some((x,j)=>j!==i&&x.toLowerCase()===value.toLowerCase())){fail('Category already exists');return}fail('');configure(renameGroup(settings,i,value))}}/><span>{n}</span><button disabled={n>0||settings.groups.length===1} aria-label="Remove category" onClick={()=>configure({...settings,groups:settings.groups.filter((_,j)=>j!==i)})}><X/></button></div>})}
 <div className="groupRow"><input placeholder="New category name" value={newGroup} onChange={e=>newName(e.target.value)}/><button onClick={()=>{const name=newGroup.trim();if(!name||['All',...settings.groups].some(g=>g.toLowerCase()===name.toLowerCase()))return fail('Choose a unique name');configure({...settings,groups:[...settings.groups,name]});newName('');fail('')}}>＋ Add</button></div>
 <button className="btn dark" disabled={busy} onClick={()=>work(async()=>{if(newGroup.trim())throw Error('Press Add for your new category first.');if(settings.groups.some(g=>!g.trim()||g!==g.trim()))throw Error('Enter a category name without extra spaces.');await publish(settings)})}>Save changes</button><button onClick={()=>show('admin')}>Cancel</button></>}
 {view==='edit'&&draft&&<form method="post" onSubmit={e=>{e.preventDefault();if(draft.feature && draft.visible && !draft.heroPhoto && !draft.media.length){
  fail('Add a homepage photo or a product cover first.');return
 }
 work(()=>publish(saveProduct(data,draft,position)))}}>
 <h3>Product editor</h3><fieldset disabled={busy}>
 {(['name','code'] as const).map(k=><label key={k}>{k}<input value={draft[k]} required onChange={e=>edit({...draft,[k]:e.target.value})}/></label>)}
 <label>Size options · optional<textarea rows={2} placeholder="12 × 14 in, 14 × 16 in, 16 × 18 in" value={draft.size||''} onChange={e=>edit({...draft,size:e.target.value})}/></label>
 <label>Rate in ₹ per piece · optional<input inputMode="decimal" type="number" min="0" max="999999999" step="0.01" value={draft.rate||''} placeholder="Private by default" onChange={e=>edit({...draft,rate:e.target.value,showRate:e.target.value?draft.showRate:false})}/></label>
 <label><input type="checkbox" disabled={!draft.rate} checked={!!draft.showRate} onChange={e=>edit({...draft,showRate:e.target.checked})}/>Show rate to customers</label>
 <label>Description · optional<textarea rows={4} placeholder="Material, pockets, handle type, printing options…" value={draft.info} onChange={e=>edit({...draft,info:e.target.value})}/></label>
 <label>Category</label><select aria-label="Category" value={draft.group} onChange={e=>edit({...draft,group:e.target.value})}>{data.groups.map(g=><option key={g}>{g}</option>)}</select>
 <select aria-label="Availability" value={draft.stock} onChange={e=>edit({...draft,stock:e.target.value})}>{['Check availability','Ready stock','Made to order','Unavailable'].map(g=><option key={g}>{g}</option>)}</select>
 <label><input type="checkbox" checked={draft.feature} onChange={e=>edit({...draft,feature:e.target.checked})}/>Feature on homepage</label>
 {draft.feature && <div className="uploadArea featureBox">
  <label htmlFor="homepagePhoto">Homepage photo</label>
  <input id="homepagePhoto" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{
   const file=e.target.files?.[0]
   e.target.value=''
   if(!file)return
   work(async()=>{
    if(!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Choose a JPG, PNG or WebP photo.')
    const result=await request('?upload',await prepare(file))
    edit({...draft,heroPhoto:result.id})
   })
  }}/>
  <p>For a seamless cream background, use a transparent PNG or a white backdrop. Your gallery stays separate.</p>
  {(draft.heroPhoto||draft.media.length>0) && <div className="heroDisc">
   <Media item={draft} src={draft.heroPhoto||draft.media[0]}/>
  </div>}
  {draft.heroPhoto?<button type="button" onClick={()=>edit({...draft,heroPhoto:undefined})}>Remove homepage photo</button>:<p>Using the first gallery photo when available.</p>}
  <label htmlFor="heroRank">Homepage position</label>
  <select id="heroRank" value={position} onChange={e=>setPosition(Number(e.target.value))}>
   {Array.from({length:otherSlides.length+1},(_,i)=><option key={i} value={i+1}>
    {i+1} · {otherSlides[i]?'Before '+otherSlides[i].name:'Last'}
   </option>)}
  </select>
  {!draft.visible&&<p>Hidden products will not appear on the homepage.</p>}
 </div>}
 <label><input type="checkbox" checked={draft.visible} onChange={e=>edit({...draft,visible:e.target.checked})}/>Visible in catalogue</label>
 <p>First photo is the cover. Drag to reorder or use arrows. Up to 12 files. MP4 up to 12 MB.</p>
 {draft.media.map((m,i)=><div className="thumb" key={m} draggable onDragStart={()=>order.current=i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorder(order.current,i)}}><Media src={m} item={draft}/><button type="button" onClick={()=>reorder(i,i-1)}>↑</button><button type="button" onClick={()=>reorder(i,i+1)}>↓</button><button type="button" onClick={()=>edit({...draft,media:draft.media.filter((_,j)=>i!==j)})}>Remove</button></div>)}
 <div className="uploadArea"><label htmlFor="photos">Add photos or videos · {draft.media.filter(m=>!m.startsWith('sample')).length}/12</label><input id="photos" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';work(async()=>{let media=draft.media.filter(m=>!m.startsWith('sample'));if(files.length+media.length>12)throw Error('Maximum 12 files');for(const f of files){const r=await request('?upload',await prepare(f));media=[...media,r.id];edit({...draft,media})}})}}/></div>
 <button className="btn dark">{busy?'Working…':'Save product'}</button><button type="button" onClick={()=>show('admin')}>Cancel</button>
 {data.items.some(p=>p.id===draft.id)&&<button type="button" onClick={()=>{if(confirm('Delete this product and its media?'))work(()=>publish({...data,items:data.items.filter(p=>p.id!==draft.id)}))}}>Delete</button>}
 </fieldset></form>}
 </div></dialog>
}
