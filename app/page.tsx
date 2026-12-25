'use client'
import {useState,useEffect,useRef} from 'react'
import {ArrowUpRight,ArrowLeft,ArrowRight,Heart,Search,X,Phone,Check,MessageCircle,ShoppingBag,BriefcaseBusiness,Plane,Gift,Folder,Flag,Expand} from 'lucide-react'
import {circleFit,featured,initial,upgrade,options,type Item,type Data} from './data'
const api='/api/catalog',wa='https://wa.me/919313808356?text=',message=(s:string)=>wa+encodeURIComponent('Hello Novelty & Quality, '+s)
const inr=(p:Item)=>p.showRate&&p.rate?new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2,minimumFractionDigits:0}).format(Number(p.rate)):''
const icons=[BriefcaseBusiness,Plane,ShoppingBag,Folder,Gift,Flag]
function Media({src,item,play=false}:{src?:string,item:Item,play?:boolean}){
 if(!src){const Icon=icons[initial.groups.indexOf(item.group)]||ShoppingBag;return <div className="placeholder"><Icon size={70} strokeWidth={1}/><span>Photo on request</span></div>}
 if(src.startsWith('sample')){let index=Number(src.slice(6)),n=index>=20?index-20:index>=4?index-4:index,side=index>=20?3:index>=4?4:2;return <div role="img" aria-label={item.name+' illustration'} className="sample" style={{backgroundImage:'url(/'+(side===4?'range':side===3?'events':'bags')+'.webp)',backgroundSize:(100*side)+'% '+(100*side)+'%',backgroundPosition:(n%side)*100/(side-1)+'% '+Math.floor(n/side)*100/(side-1)+'%'}}/>}
 const url=api+'?media='+src
 return src.endsWith('mp4')?<video src={url} controls={play} muted={!play} playsInline preload="metadata"/>:<img src={url} alt={item.name} onLoad={e=>{
  const img=e.currentTarget
  if(img.parentElement?.classList.contains('heroDisc'))
   img.style.setProperty('--fit',circleFit(img.naturalWidth,img.naturalHeight))
 }}/>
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
 const [data,set]=useState<Data>(()=>upgrade(initial)),[error,fail]=useState(''),[view,show]=useState(''),[idx,slide]=useState(0),[query,search]=useState(''),[group,filter]=useState('All'),[saved,save]=useState<string[]>([]),[active,select]=useState<Item|null>(null),[frame,go]=useState(0),[zoom,enlarge]=useState(false),[stock,ready]=useState(false),[amount,qty]=useState('')
 const [size,pickSize]=useState('')
 const drag=useRef(0),dlg=useRef<HTMLDialogElement>(null)
 useEffect(()=>{
 try{save(JSON.parse(localStorage.nqList||'[]'))}catch{}
 fetch(api,{cache:'no-store'}).then(r=>r.ok?r.json() as Promise<{data:Data}>:Promise.reject()).then((s:{data:Data})=>{
 set(s.data)
 const id=new URLSearchParams(location.search).get('item'),item=s.data.items.find((p:Item)=>p.id===id&&p.visible)
 if(item)open(item)

 }).catch(()=>fail('Live catalogue unavailable. Showing the sample range. Reload to reconnect.'))
 },[])
 useEffect(()=>{if(view){dlg.current?.showModal();if(dlg.current)dlg.current.scrollTop=0}else dlg.current?.close()},[view])
 const headline=data.title.trim().replace(/[.]+$/,'').split(/\s+/)
 const accent=headline.slice(-2).join(' ')==='your brand'?2:1
 const items=data.items.filter(p=>p.visible),heroes=featured(items),hero=heroes[idx%heroes.length]
 const list=items.filter(p=>(group==='All'||group===p.group)&&(!stock||p.stock==='Ready stock')&&[p.name,p.info,p.code,p.group,p.size||''].join(' ').toLowerCase().includes(query.toLowerCase().trim()))
 const chosen=items.filter(p=>saved.includes(p.id))
 function toggle(p:Item){const arr=saved.includes(p.id)?saved.filter(x=>x!==p.id):[...saved,p.id];save(arr);localStorage.nqList=JSON.stringify(arr)}
 function open(p:Item){pickSize(options(p)[0]||'');go(0);enlarge(false);select(p);qty('');show('item');if(dlg.current)dlg.current.scrollTop=0}
 function browse(g:string){filter(g);search('');ready(false);show('');requestAnimationFrame(()=>document.getElementById('catalogue')?.scrollIntoView())}
 function move(n:number){if(heroes.length)slide(x=>(x+n+heroes.length)%heroes.length)}
 function ask(ps:Item[]){return message('please share photos and availability for '+ps.map(p=>p.name+' ('+p.code+')').join(', ')+(view==='item'&&size?' • Size '+size:'')+(view==="item"&&amount&&ps.length===1?' • Quantity '+amount:'')+'.')}
 function fav(p:Item){return <button className="heart" aria-label={'Shortlist '+p.name} aria-pressed={saved.includes(p.id)} onClick={()=>toggle(p)}><Heart size={19} fill={saved.includes(p.id)?'currentColor':'none'}/></button>}
 function card(p:Item){return <article key={p.id}>{fav(p)}<button className="card" onClick={()=>open(p)}><div className="visual"><Media item={p} src={p.media[0]}/></div><div className="meta">{p.code}　·　{p.stock==='Check availability'?'Bulk & Logo Print':p.stock}</div><strong>{p.name}<ArrowUpRight size={19}/></strong><div className="spec">{options(p).length>1?options(p).length+' sizes':options(p)[0]}<b>{inr(p)}</b></div></button></article>}
 const contact=<a className="btn red" href={message('I would like to enquire about your product range.')} target="_blank" rel="noreferrer"><MessageCircle/> WhatsApp</a>
 return <>
 <header><a className="brand" href="#home"><b>N<span>&</span>Q</b><div>Novelty & Quality<small>NEW DELHI • INDIA</small></div></a><nav><a href="#catalogue">Catalogue</a><a href="#range">Collections</a><a href="#contact">Contact</a></nav><div className="line"><button aria-label="Shortlist" onClick={()=>show('saved')}><Heart/> {chosen.length}</button>{contact}</div></header>
 {error&&!view&&<p role="alert">{error}</p>}
 <main id="home">
 <section className="hero"><div className="copy"><label><span className="stroke"/> CUSTOM BAGS & CORPORATE GIFTS</label><h1>{headline.slice(0,-accent).join(' ')} <i>{headline.slice(-accent).join(' ')}</i></h1><p>{data.intro}</p><a className="btn dark" href="#catalogue">Explore catalogue <ArrowUpRight/></a>
 <span className="bulkBadge">Custom Logo Printing Available  ·  Bulk Orders</span></div>
 {hero&&<div className="stage" onPointerDown={e=>drag.current=e.clientX} onPointerUp={e=>{let dx=e.clientX-drag.current;if(Math.abs(dx)>45)move(dx>0?-1:1)}} onPointerMove={e=>{let r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--turn',((e.clientX-r.left)/r.width-.5)*15+'deg')}}>
 <button key={hero.id} className="object" onClick={e=>{if(!e.detail||Math.abs(e.clientX-drag.current)<45)open(hero)}}><span className="heroDisc"><Media src={hero.heroPhoto||hero.media[0]} item={hero}/></span></button>
 <div className="control"><button aria-label="Previous product" onClick={()=>move(-1)}><ArrowLeft/></button><button onClick={()=>open(hero)}>{hero.name}</button><button aria-label="Next product" onClick={()=>move(1)}><ArrowRight/></button></div></div>}
 </section>
 <section id="range"><CategoryLoop>{data.groups.map((g,j)=>{const products=items.filter(p=>p.group===g),cover=products.find(p=>p.media.length),Icon=icons[j%icons.length];return <button key={g} onClick={()=>browse(g)} className={group===g?'picked':''}><div>{cover?<Media item={cover} src={cover.media[0]}/>:<Icon size={40}/>}</div><strong>{g}</strong><small>{products.length} {products.length===1?'product':'products'}</small></button>})}</CategoryLoop></section>
 <section id="catalogue"><label>01　/　OUR COLLECTION</label><div className="heading"><div className="catalogueCopy"><h2>{group==='All'?<>Product <i>catalogue</i></>:group}</h2>
 <p>All products can be customised with your brand logo printing. Shortlist items to enquire for bulk rates.</p></div>
 <div className="search"><Search/><input type="search" placeholder="Search product or code" value={query} onChange={e=>search(e.target.value)}/></div></div>
 <div className="filters">{['All',...data.groups].map(g=><button key={g} className={g===group?'on':''} onClick={()=>browse(g)}>{g}</button>)}<button className={stock?'on':''} onClick={()=>ready(!stock)}><Check size={16}/> Ready stock</button></div>
 <div className="grid" key={group}>{list.map(card)}</div>{!list.length&&<p>No matching products. <button onClick={()=>{filter('All');search('');ready(false)}}>Reset filters</button></p>}</section>
 </main>
 <footer id="contact"><div><label>02　/　ENQUIRIES</label><h2>Order with <i>your brand logo</i></h2>
 <p>Share your quantity & logo requirements for fast bulk pricing. Speak directly with Diwakar.</p>{contact}</div><div><strong>Diwakar Bhatia</strong><a href="tel:+919810844321"><Phone size={16}/> +91 98108 44321</a><a href="https://wa.me/919313808356">WhatsApp　+91 93138 08356</a><a href="mailto:noveltyquality@gmail.com">noveltyquality@gmail.com</a><a href="mailto:noveltyquality01@gmail.com">noveltyquality01@gmail.com</a></div><div><strong>Novelty & Quality</strong>8742/14B Neem Chowk, Shidipura,<br/>Karol Bagh, New Delhi – 110005<a href="https://www.google.com/maps/search/?api=1&query=8742%2F14B+Neem+Chowk+Shidipura+Karol+Bagh+New+Delhi" target="_blank">Open map ↗</a></div></footer>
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
 <div className="details"><div className="meta">{active.code}　·　{active.stock==='Check availability'?'Bulk & Logo Print':active.stock}</div>
 <h3>{active.name}</h3>{inr(active)&&<h4>{inr(active)}</h4>}

 {options(active).length>0&&<><label>Choose size</label><div className="sizes">{options(active).map((v,i)=><button key={i} className={size===v?'on':''} onClick={()=>pickSize(v)}>{v}</button>)}</div></>}
 {active.info&&<><label>Description</label><p className="desc">{active.info}</p></>}
 <div className="enquire"><input aria-label="Quantity" placeholder="Qty (optional)" type="number" min="1" value={amount} onChange={e=>qty(e.target.value)}/>
 <a className="btn red" href={ask([active])} target="_blank" rel="noreferrer"><MessageCircle/> WhatsApp enquiry</a></div>
 </div>
 {items.some(p=>p.id!==active.id&&p.group===active.group)&&<><h3>More in {active.group}</h3><div className="grid">{items.filter(p=>p.id!==active.id&&p.group===active.group).map(card)}</div></>}
 </div>}
 {view==='saved'&&<><h3>Your shortlist</h3>{!chosen.length?<p>Tap a heart to save products here.</p>:<><div className="grid">{chosen.map(card)}</div><a className="btn red" target="_blank" href={ask(chosen)}>Enquire about all {chosen.length} <ArrowUpRight/></a></>}</>}
 </div></dialog></>
}
