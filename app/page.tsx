'use client'
import {useState,useEffect,useRef} from 'react'
import {ArrowUpRight,ArrowLeft,ArrowRight,Heart,Search,X,Phone,Plus,Image as Photo,ChevronRight,Check,MessageCircle,ShoppingBag,BriefcaseBusiness,Plane,Gift,Folder,Flag,Expand} from 'lucide-react'
import {initial,upgrade,options,renameGroup,type Item,type Data} from './data'
const api='/api/catalog',wa='https://wa.me/919313808356?text=',message=(s:string)=>wa+encodeURIComponent('Hello Novelty & Quality, '+s)
const inr=(p:Item)=>p.showRate&&p.rate?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(p.rate)):''
const icons=[BriefcaseBusiness,Plane,ShoppingBag,Folder,Gift,Flag]
function Media({src,item,play=false}:{src?:string,item:Item,play?:boolean}){
 if(!src){const Icon=icons[initial.groups.indexOf(item.group)]||ShoppingBag;return <div className="placeholder"><Icon size={70} strokeWidth={1}/><span>Photo on request</span></div>}
 if(src.startsWith('sample')){let index=Number(src.slice(6)),n=index>=20?index-20:index>=4?index-4:index,side=index>=20?3:index>=4?4:2;return <div role="img" aria-label={item.name+' illustration'} className="sample" style={{backgroundImage:'url(/'+(side===4?'range':side===3?'events':'bags')+'.webp)',backgroundSize:(100*side)+'% '+(100*side)+'%',backgroundPosition:(n%side)*100/(side-1)+'% '+Math.floor(n/side)*100/(side-1)+'%'}}/>}
 const url=api+'?media='+src
 return src.endsWith('mp4')?<video src={url} controls={play} muted={!play} playsInline preload="metadata"/>:<img src={url} alt={item.name}/>
}
async function request(query:string,body?:Blob|string){
 const r=await fetch(api+query,{method:'POST',headers:{'x-nq':'1'},body})
 if(!r.ok)throw Error(r.status===401||r.status===403?'Admin login required. Check email, password and admin ID. Reload if your session expired.':r.status===409?'Catalogue changed. Reload before editing.':r.status===400?'Check names, unique codes and media count.':r.status===413?'Upload too large.':'Could not save. Check access and file format.')
 return r.json() as Promise<{revision:number,id:string}>
}
async function prepare(f:File){
 if(f.type==='video/mp4'){if(f.size>12582912)throw Error('MP4 must be under 12 MB');return f}
 if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>20971520)throw Error('Choose JPG, PNG or WebP under 20 MB.')
 const b=await createImageBitmap(f),c=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(b.width,b.height))
 c.width=Math.round(b.width*scale);c.height=Math.round(b.height*scale);c.getContext('2d')!.drawImage(b,0,0,c.width,c.height);b.close()
 return new Promise<Blob>((ok,no)=>c.toBlob(x=>x?ok(x):no(Error('Could not process image')),'image/webp',.88))
}
function CategoryLoop({children}:{children:React.ReactNode}){
 const rail=useRef<HTMLDivElement>(null)
 const [paused,setPaused]=useState(false)
 useEffect(()=>{
  const el=rail.current
  if(!el||paused)return
  el.querySelectorAll<HTMLElement>('[aria-hidden] button').forEach(b=>b.tabIndex=-1)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const hover=matchMedia('(hover:hover)')
  let last=0,frame=0,remainder=0,resume=0,held=false,visible=false
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
  observer.observe(el)
  const hold=()=>{held=true}
  const release=()=>{if(held){held=false;resume=performance.now()+1300}}
  const wheel=()=>{resume=performance.now()+1500}
  function run(now:number){
   frame=requestAnimationFrame(run)
   const dt=Math.min(50,now-last)
   last=now
   if(!el||!visible||reduced.matches||held||now<resume||document.hidden||
      (hover.matches&&el.matches(':hover'))||el.querySelector(':focus-visible'))return
   const width=el.children[1]?.getBoundingClientRect().width
   if(!width)return
   remainder+=dt*.032
   const pixels=Math.floor(remainder)
   remainder-=pixels
   if(pixels)el.scrollLeft=(el.scrollLeft+pixels)%width
  }
  el.addEventListener('pointerdown',hold)
  el.addEventListener('wheel',wheel,{passive:true})
  window.addEventListener('pointerup',release)
  window.addEventListener('pointercancel',release)
  frame=requestAnimationFrame(run)
  return ()=>{cancelAnimationFrame(frame);observer.disconnect()
   el.removeEventListener('pointerdown',hold);el.removeEventListener('wheel',wheel)
   window.removeEventListener('pointerup',release);window.removeEventListener('pointercancel',release)}
 },[paused,Array.isArray(children)?children.length:1])
 return <><div className="categoryTitle"><label>Browse by category</label>
 <button aria-label={paused?'Play category animation':'Pause category animation'} onClick={()=>setPaused(!paused)}>{paused?'▶':'Ⅱ'}</button></div>
 <div className="categoryRail" ref={rail}>{[0,1,2].map(n=><div key={n} className="collections" aria-hidden={n?true:undefined}>{children}</div>)}</div></>
}
export default function Page(){
 const [data,set]=useState<Data>(()=>upgrade(initial)),[status,auth]=useState({setup:false,admin:false,revision:0}),[busy,wait]=useState(false),[error,fail]=useState(''),[view,show]=useState(''),[draft,edit]=useState<Item|null>(null),[idx,slide]=useState(0),[query,search]=useState(''),[group,filter]=useState('All'),[saved,save]=useState<string[]>([]),[active,select]=useState<Item|null>(null),[frame,go]=useState(0),[zoom,enlarge]=useState(false),[stock,ready]=useState(false),[amount,qty]=useState(''),[settings,configure]=useState(initial)
 const [size,pickSize]=useState(''),[newGroup,newName]=useState(''),[adminGroup,scope]=useState('All'),[term,find]=useState('')
 const drag=useRef(0),dlg=useRef<HTMLDialogElement>(null),order=useRef(0)
 useEffect(()=>{
 const openAdmin=()=>{if(location.hash==='#admin')show('admin')}
 openAdmin()
 window.addEventListener('hashchange',openAdmin)
 try{save(JSON.parse(localStorage.nqList||'[]'))}catch{}
 fetch(api,{cache:'no-store'}).then(r=>r.ok?r.json() as Promise<{data:Data,admin:boolean,setup:boolean,revision:number}>:Promise.reject()).then((s:{data:Data,admin:boolean,setup:boolean,revision:number})=>{
 set(s.data);auth(s)
 const id=new URLSearchParams(location.search).get('item'),item=s.data.items.find((p:Item)=>p.id===id&&p.visible)
 if(item&&location.hash!=='#admin')open(item)

 }).catch(()=>fail('Live catalogue unavailable. Showing the sample range. Reload to reconnect.'))
 return ()=>window.removeEventListener('hashchange',openAdmin)
 },[])
 useEffect(()=>{if(view){dlg.current?.showModal();if(dlg.current)dlg.current.scrollTop=0}else dlg.current?.close()},[view])
 const items=data.items.filter(p=>p.visible),picks=items.filter(p=>p.feature&&p.media.length),heroes=picks.length?picks:items,hero=heroes[idx%heroes.length]
 const list=items.filter(p=>(group==='All'||group===p.group)&&(!stock||p.stock==='Ready stock')&&[p.name,p.info,p.code,p.group,p.size||''].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
 const chosen=items.filter(p=>saved.includes(p.id))
 function toggle(p:Item){const arr=saved.includes(p.id)?saved.filter(x=>x!==p.id):[...saved,p.id];save(arr);localStorage.nqList=JSON.stringify(arr)}
 function open(p:Item){pickSize(options(p)[0]||'');go(0);enlarge(false);select(p);qty('');show('item');if(dlg.current)dlg.current.scrollTop=0}
 function browse(g:string){filter(g);search('');ready(false);show('');requestAnimationFrame(()=>document.getElementById('catalogue')?.scrollIntoView())}
 function move(n:number){if(heroes.length)slide(x=>(x+n+heroes.length)%heroes.length)}
 function ask(ps:Item[]){return message('please share photos and availability for '+ps.map(p=>p.name+' ('+p.code+')').join(', ')+(view==='item'&&size?' • Size '+size:'')+(view==="item"&&amount&&ps.length===1?' • Quantity '+amount:'')+'.')}
 async function work(fn:()=>Promise<void>){wait(true);fail('');try{await fn()}catch(e){fail(String(e))}finally{wait(false)}}
 async function publish(next:Data){
 const r=await request('',JSON.stringify({data:next,revision:status.revision}));scope('All');find('');set(next);auth({...status,revision:r.revision});slide(0);filter('All');show('admin')
 }
 function form(p:Item){edit({...p});show('edit')}
 function fav(p:Item){return <button className="heart" aria-label={'Shortlist '+p.name} aria-pressed={saved.includes(p.id)} onClick={()=>toggle(p)}><Heart size={19} fill={saved.includes(p.id)?'currentColor':'none'}/></button>}
 function card(p:Item){return <article key={p.id}>{fav(p)}<button className="card" onClick={()=>open(p)}><div className="visual"><Media item={p} src={p.media[0]}/>{p.media[0]?.startsWith('sample')&&<small>Illustration</small>}</div><div className="meta">{p.code}　·　{p.stock}</div><strong>{p.name}<ArrowUpRight size={19}/></strong><div className="spec">{options(p).length>1?options(p).length+' sizes':options(p)[0]}<b>{inr(p)}</b></div></button></article>}
 function reorder(a:number,b:number){if(!draft||b<0||b>=draft.media.length)return;const media=draft.media.slice();media.splice(b,0,media.splice(a,1)[0]);edit({...draft,media})}
 const contact=<a className="btn red" href={message('I would like to enquire about your product range.')} target="_blank" rel="noreferrer"><MessageCircle/> WhatsApp</a>
 return <>
 <header><a className="brand" href="#home"><b>N<span>&</span>Q</b><div>Novelty & Quality<small>NEW DELHI • INDIA</small></div></a><nav><a href="#catalogue">Catalogue</a><a href="#range">Collections</a><a href="#contact">Contact</a></nav><div className="line"><button aria-label="Shortlist" onClick={()=>show('saved')}><Heart/> {chosen.length}</button>{contact}</div></header>
 {error&&!view&&<p role="alert">{error}</p>}
 <main id="home">
 <section className="hero"><div className="copy"><label><span className="stroke"/> BAGS & PROMOTIONAL GIFTS</label><h1>{data.title.split(' ').slice(0,-1).join(' ')} <i>{data.title.split(' ').at(-1)}</i></h1><p>{data.intro}</p><a className="btn dark" href="#catalogue">Explore catalogue <ArrowUpRight/></a></div>
 {hero&&<div className="stage" onPointerDown={e=>drag.current=e.clientX} onPointerUp={e=>{let dx=e.clientX-drag.current;if(Math.abs(dx)>45)move(dx>0?-1:1)}} onPointerMove={e=>{let r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--turn',((e.clientX-r.left)/r.width-.5)*15+'deg')}}>
 <div className="halo"/><div className="orbit"/><button key={hero.id} className="object" onClick={e=>{if(!e.detail||Math.abs(e.clientX-drag.current)<45)open(hero)}}><Media src={hero.media[0]} item={hero}/></button>
 <div className="control"><button aria-label="Previous product" onClick={()=>move(-1)}><ArrowLeft/></button><button onClick={()=>open(hero)}><small>{hero.media[0]?.startsWith('sample')?'ILLUSTRATION · ':''}{idx%heroes.length+1} / {heroes.length}</small>{hero.name}</button><button aria-label="Next product" onClick={()=>move(1)}><ArrowRight/></button></div></div>}
 </section>
 <section id="range"><CategoryLoop>{data.groups.map((g,j)=>{const products=items.filter(p=>p.group===g),cover=products.find(p=>p.media.length),Icon=icons[j%icons.length];return <button key={g} onClick={()=>browse(g)} className={group===g?'picked':''}><div>{cover?<Media item={cover} src={cover.media[0]}/>:<Icon size={40}/>}</div><strong>{g}</strong><small>{products.length} {products.length===1?'product':'products'}</small></button>})}</CategoryLoop></section>
 <section id="catalogue"><label>01　/　OUR COLLECTION</label><div className="heading"><h2>{group==='All'?<>Product <i>catalogue</i></>:group}</h2><div className="search"><Search/><input type="search" placeholder="Search product or code" value={query} onChange={e=>search(e.target.value)}/></div></div>
 <div className="filters">{['All',...data.groups].map(g=><button key={g} className={g===group?'on':''} onClick={()=>browse(g)}>{g}</button>)}<button className={stock?'on':''} onClick={()=>ready(!stock)}><Check size={16}/> Ready stock</button></div>
 <div className="grid" key={group}>{list.map(card)}</div>{!list.length&&<p>No matching products. <button onClick={()=>{filter('All');search('');ready(false)}}>Reset filters</button></p>}</section>
 </main>
 <footer id="contact"><div><label>02　/　ENQUIRIES</label><h2>Talk to <i>Diwakar.</i></h2>{contact}</div><div><strong>Diwakar Bhatia</strong><a href="tel:+919810844321"><Phone size={16}/> +91 98108 44321</a><a href="https://wa.me/919313808356">WhatsApp　+91 93138 08356</a><a href="mailto:noveltyquality@gmail.com">noveltyquality@gmail.com</a><a href="mailto:noveltyquality01@gmail.com">noveltyquality01@gmail.com</a></div><div><strong>Novelty & Quality</strong>8742/14B Neem Chowk, Shidipura,<br/>Karol Bagh, New Delhi – 05<a href="https://www.google.com/maps/search/?api=1&query=8742%2F14B+Neem+Chowk+Shidipura+Karol+Bagh+New+Delhi" target="_blank">Open map ↗</a>{<button onClick={()=>show('admin')}>Admin panel →</button>}</div></footer>
 <dialog className={view==='item'?'detail':''} ref={dlg} onCancel={()=>show('')} onClick={e=>{if(e.target===dlg.current)show('')}}><div className="inside"><button className="close" aria-label="Close" onClick={()=>show('')}><X/></button>
 {error&&<p role="alert">{error}</p>}
 {view==='item'&&active&&<div className="productPage">
 <div className="crumb"><button onClick={()=>show('')}>← Catalogue</button><span>/</span><button onClick={()=>browse(active.group)}>{active.group}</button></div>
 <div className="photoStage">
 <div key={active.id+frame} className={'gallery '+(zoom?'zoom':'')} onClick={()=>{if(active.media[frame]&&!active.media[frame].endsWith('mp4'))enlarge(!zoom)}}>
 <Media item={active} src={active.media[frame]} play/></div>
 {active.media.length>1&&<><button className="prev" aria-label="Previous photo" onClick={()=>{go((frame+active.media.length-1)%active.media.length);enlarge(false)}}><ArrowLeft/></button>
 <button className="next" aria-label="Next photo" onClick={()=>{go((frame+1)%active.media.length);enlarge(false)}}><ArrowRight/></button></>}
 {fav(active)}
 </div>
 {active.media.length>1&&<div className="thumbs">{active.media.map((m,i)=><button aria-label={'View media '+(i+1)} key={m} className={frame===i?'selectedPhoto':''} onClick={()=>{go(i);enlarge(false)}}><Media src={m} item={active}/></button>)}</div>}
 <div className="details"><div className="meta">{active.code}　·　{active.stock}</div>
 <h3>{active.name}</h3>{inr(active)&&<h4>{inr(active)}</h4>}
 {active.media[frame]?.startsWith('sample')&&<div className="note">Illustration · Ask for current photos</div>}
 {options(active).length>0&&<><label>Choose size</label><div className="sizes">{options(active).map((v,i)=><button key={i} className={size===v?'on':''} onClick={()=>pickSize(v)}>{v}</button>)}</div></>}
 {active.info&&<><label>Description</label><p className="desc">{active.info}</p></>}
 <div className="enquire"><input aria-label="Quantity" placeholder="Qty (optional)" type="number" min="1" value={amount} onChange={e=>qty(e.target.value)}/>
 <a className="btn red" href={ask([active])} target="_blank" rel="noreferrer"><MessageCircle/> WhatsApp enquiry</a></div>
 </div>
 {items.some(p=>p.id!==active.id&&p.group===active.group)&&<><h3>More in {active.group}</h3><div className="grid">{items.filter(p=>p.id!==active.id&&p.group===active.group).map(card)}</div></>}
 </div>}
 {view==='saved'&&<><h3>Your shortlist</h3>{!chosen.length?<p>Tap a heart to save products here.</p>:<><div className="grid">{chosen.map(card)}</div><a className="btn red" target="_blank" href={ask(chosen)}>Enquire about all {chosen.length} <ArrowUpRight/></a></>}</>}
 {view==='admin'&&<><h3>Catalogue studio</h3>{status.admin?<><div className="line"><button className="btn red" onClick={()=>form({name:'',id:crypto.randomUUID(),group:adminGroup==='All'?data.groups[0]:adminGroup,media:[],code:'',stock:'Check availability',visible:true,feature:false,info:''})}><Plus/>New product</button><button onClick={()=>{configure(data);newName('');show('settings')}}>Categories & banner</button><button onClick={()=>work(async()=>{await request('?logout');location.replace('/');location.reload()})}>Sign out</button></div>
 <input type="search" placeholder="Find product or code" value={term} onChange={e=>find(e.target.value)}/><select aria-label="Filter admin products" value={adminGroup} onChange={e=>scope(e.target.value)}>{['All',...data.groups].map(g=><option key={g}>{g}</option>)}</select>
 {data.items.filter(p=>(adminGroup==='All'||adminGroup===p.group)&&(p.name+p.code).toLowerCase().includes(term.toLowerCase())).map(p=><button className="entry" key={p.id} onClick={()=>form(p)}><small>{p.code}</small>{p.name} {!p.visible?' · Hidden':p.feature?' ★':''}<ChevronRight/></button>)}</>:<form onSubmit={e=>{e.preventDefault();const form=new FormData(e.currentTarget);work(async()=>{await request('?login',JSON.stringify(Object.fromEntries(form)));location.hash='admin';location.reload()})}}><label>Email<input type="email" name="email" autoComplete="username" required/></label><label>Password<input type="password" name="password" autoComplete="current-password" required/></label><button disabled={busy} className="btn dark">Admin login</button></form>}</>}
 {view==='settings'&&<><h3>Homepage & groups</h3>Headline<input value={settings.title} onChange={e=>configure({...settings,title:e.target.value})}/>Introduction<textarea value={settings.intro} onChange={e=>configure({...settings,intro:e.target.value})}/><h3>Categories</h3>
 <p>Rename a category to update its products. Move products before removing their category.</p>
 {settings.groups.map((g,i)=>{const n=settings.items.filter(p=>p.group===g).length;return <div key={i} className="groupRow"><input aria-label={'Category '+(i+1)} value={g} onChange={e=>{const value=e.target.value;if(settings.groups.some((x,j)=>j!==i&&x.toLowerCase()===value.toLowerCase())){fail('Category already exists');return}fail('');configure(renameGroup(settings,i,value))}}/><span>{n}</span><button disabled={n>0||settings.groups.length===1} aria-label="Remove category" onClick={()=>configure({...settings,groups:settings.groups.filter((_,j)=>j!==i)})}><X/></button></div>})}
 <div className="groupRow"><input placeholder="New category name" value={newGroup} onChange={e=>newName(e.target.value)}/><button onClick={()=>{const name=newGroup.trim();if(!name||['All',...settings.groups].some(g=>g.toLowerCase()===name.toLowerCase()))return fail('Choose a unique name');configure({...settings,groups:[...settings.groups,name]});newName('');fail('')}}>＋ Add</button></div>
 <button className="btn dark" disabled={busy} onClick={()=>work(async()=>{if(newGroup.trim())throw Error('Press Add for your new category first.');if(settings.groups.some(g=>!g.trim()||g!==g.trim()))throw Error('Enter a category name without extra spaces.');await publish(settings)})}>Save changes</button><button onClick={()=>show('admin')}>Cancel</button></>}
 {view==='edit'&&draft&&<form onSubmit={e=>{e.preventDefault();work(()=>publish({...data,items:[draft,...data.items.filter(p=>p.id!==draft.id)]}))}}>
 <h3>Product editor</h3><fieldset disabled={busy}>
 {(['name','code'] as const).map(k=><label key={k}>{k}<input value={draft[k]} required onChange={e=>edit({...draft,[k]:e.target.value})}/></label>)}
 <label>Size options · optional<textarea rows={2} placeholder="12 × 14 in, 14 × 16 in, 16 × 18 in" value={draft.size||''} onChange={e=>edit({...draft,size:e.target.value})}/></label>
 <label>Rate in ₹ per piece · optional<input inputMode="decimal" type="number" min="0" max="999999999" step="0.01" value={draft.rate||''} placeholder="Private by default" onChange={e=>edit({...draft,rate:e.target.value,showRate:e.target.value?draft.showRate:false})}/></label>
 <label><input type="checkbox" disabled={!draft.rate} checked={!!draft.showRate} onChange={e=>edit({...draft,showRate:e.target.checked})}/>Show rate to customers</label>
 <label>Description · optional<textarea rows={4} placeholder="Material, pockets, handle type, printing options…" value={draft.info} onChange={e=>edit({...draft,info:e.target.value})}/></label>
 <label>Category</label><select aria-label="Category" value={draft.group} onChange={e=>edit({...draft,group:e.target.value})}>{data.groups.map(g=><option key={g}>{g}</option>)}</select>
 <select aria-label="Availability" value={draft.stock} onChange={e=>edit({...draft,stock:e.target.value})}>{['Check availability','Ready stock','Made to order','Unavailable'].map(g=><option key={g}>{g}</option>)}</select>
 {(['feature','visible'] as const).map(k=><label key={k}><input type="checkbox" checked={draft[k]} onChange={e=>edit({...draft,[k]:e.target.checked})}/>{k==='feature'?'Feature on homepage':'Visible in catalogue'}</label>)}
 <p>First photo is the cover. Drag to reorder or use arrows. Up to 12 files. MP4 up to 12 MB.</p>
 {draft.media.map((m,i)=><div className="thumb" key={m} draggable onDragStart={()=>order.current=i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorder(order.current,i)}}><Media src={m} item={draft}/><button type="button" onClick={()=>reorder(i,i-1)}>↑</button><button type="button" onClick={()=>reorder(i,i+1)}>↓</button><button type="button" onClick={()=>edit({...draft,media:draft.media.filter((_,j)=>i!==j)})}>Remove</button></div>)}
 <div className="uploadArea"><label htmlFor="photos">Add photos or videos · {draft.media.filter(m=>!m.startsWith('sample')).length}/12</label><input id="photos" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';work(async()=>{let media=draft.media.filter(m=>!m.startsWith('sample'));if(files.length+media.length>12)throw Error('Maximum 12 files');for(const f of files){const r=await request('?upload',await prepare(f));media=[...media,r.id];edit({...draft,media})}})}}/></div>
 <button className="btn dark">{busy?'Working…':'Save product'}</button><button type="button" onClick={()=>show('admin')}>Cancel</button>
 {data.items.some(p=>p.id===draft.id)&&<button type="button" onClick={()=>{if(confirm('Delete this product and its media?'))work(()=>publish({...data,items:data.items.filter(p=>p.id!==draft.id)}))}}>Delete</button>}
 </fieldset></form>}
 </div></dialog></>
}
