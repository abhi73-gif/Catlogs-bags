export const groups=['Work bags','Travel','Jute & carry','Office','Gifts','Events']
const ranges=['Conference Bag|M.R. Bag|Brief Case|Portfolio Bag|Laptop Bag','Travelling Bag|Overnighter Bag|Trolley Bag','Jute Bag|Carry Bags','Conference File Folder|Cheque Book Folder|Ticket Folder|Organiser|Card Holder|Visiting Card Holder|ATM Card Holder','Mug|Medal|Wooden Items|Gents Wallet|Leather Key Chain|Ball Pens','Balloons|Caps|Demo Tent|Garden Umbrella|T-Shirt|Lanyard (Dori)']
export type Item={heroPhoto?:string,heroRank?:number,size?:string,rate?:string,showRate?:boolean,id:string,name:string,group:string,code:string,info:string,stock:string,media:string[],feature:boolean,visible:boolean}
export type Data={edition?:number,groups:string[],items:Item[],title:string,intro:string}
export const initial:Data={groups,title:'Bags that carry your brand',intro:'Bulk corporate bags, eco-friendly jute totes & promotional gifts from Karol Bagh, New Delhi — customised with your company logo printing. Shortlist your favourites and get a quick quote on WhatsApp.',items:ranges.flatMap((s,j)=>s.split('|').map((name,k)=>{
 const photo=['Conference Bag','Jute Bag','Travelling Bag','Mug'].indexOf(name)
 return {name,id:'p'+j+'-'+k,code:'NQ-'+(j+1)+'0'+(k+1),group:groups[j],info:'',stock:'Check availability',feature:photo>=0,visible:true,media:photo>=0?['sample'+photo]:[]}
})).sort((a,b)=>Number(b.feature)-Number(a.feature)||a.media.join().localeCompare(b.media.join()))}

function upgradeSamples(source:Data):Data{
 if(!source.edition){
 const ids='p0-1 p0-2 p0-3 p0-4 p1-1 p1-2 p2-1 p3-0 p3-1 p3-2 p3-3 p3-4 p3-5 p3-6 p4-3 p4-4 p4-1 p4-2 p4-5 p5-0 p5-1 p5-2 p5-3 p5-4 p5-5'.split(' ')
 source={...source,edition:2,items:source.items.map(p=>{
 const index=ids.indexOf(p.id)
 return index>=0&&!p.media.length&&initial.items.some(x=>x.id===p.id&&x.name===p.name)?{...p,media:['sample'+(index+4)]}:p
 })}
 }
 else return source
 const legacy='Jute & carry'
 if(!source.groups.includes(legacy)||source.groups.includes('Jute Bags')||source.groups.includes('Carry Bags'))return source
 return {...source,groups:source.groups.flatMap(g=>g===legacy?['Jute Bags','Carry Bags']:[g]),items:source.items.map(p=>p.group===legacy?{...p,group:/jute/i.test(p.name)?'Jute Bags':'Carry Bags'}:p)}
}
export function renameGroup(d:Data,index:number,value:string){
 const old=d.groups[index]
 return {...d,groups:d.groups.map((g,i)=>i===index?value:g),items:d.items.map(p=>p.group===old?{...p,group:value}:p)}
}
export function options(p:Item){return (p.size||'').split(/[,;\n]/).map(s=>s.trim()).filter(Boolean)}
export function publicItem(p:Item){
 const {rate,showRate,...base}=p
 if(!p.feature){delete base.heroPhoto;delete base.heroRank}
 return showRate===true&&rate?{...base,rate,showRate:true}:base
}

const categoryNames = new Map([
 ['Work bags', 'Work Bags'], ['Travel', 'Travel Bags'],
 ['Office', 'Office Essentials'], ['Gifts', 'Corporate Gifts'], ['Events', 'Event Supplies']
])
const productNames = new Map([
 ['Travelling Bag', 'Travel Bag'], ['Brief Case', 'Briefcase'],
 ['Wooden Items', 'Wooden Desk Gifts'], ['Gents Wallet', "Men's Leather Wallet"],
 ['Leather Key Chain', 'Leather Keychain'], ['Ball Pens', 'Promotional Ball Pens'],
 ['Lanyard (Dori)', 'ID Card Lanyard (Dori)']
])

// Apply the same labels to existing Supabase records and the initial catalogue.
export function upgrade(source:Data):Data {
 const data = upgradeSamples(source)
 const category = (g:string) => categoryNames.get(g) ?? g
 const oldIntro = 'Bags, jute totes and business gifts from Karol Bagh, New Delhi. Shortlist your favourites and enquire directly with Diwakar.'
 return {
  ...data,
  title: /^Bags that mean business[.]?$/i.test(data.title.trim()) ? initial.title : data.title,
  intro: data.intro.trim() === oldIntro ? initial.intro : data.intro,
  groups: [...new Set(data.groups.map(category))],
  items: data.items.map(item => ({
   ...item,
   group: category(item.group),
   name: item.code === 'NQ-302' && item.name === 'Carry Bags'
    ? 'Carry Bag' : productNames.get(item.name) ?? item.name
  }))
 }
}

// Existing featured items keep their old sequence until a position is saved.
export function featured(items:Item[]){
 return items.filter(p=>p.visible && p.feature && (p.heroPhoto || p.media.length))
  .sort((a,b)=>(a.heroRank ?? Infinity)-(b.heroRank ?? Infinity))
}

export function saveProduct(data:Data, draft:Item, position:number):Data {
 const others=featured(data.items).filter(p=>p.id!==draft.id)
 if(featured([draft]).length)others.splice(Math.max(0,position-1),0,draft)
 const positions=new Map(others.map((p,i)=>[p.id,i+1]))
 const exists=data.items.some(p=>p.id===draft.id)
 const items=exists ? data.items.map(p=>p.id===draft.id?draft:p) : [draft,...data.items]
 return {...data,items:items.map(p=>({...p,heroRank:positions.get(p.id)}))}
}

// Limit the diagonal of the contained photo to 98% of the circle diameter.
export function circleFit(w:number,h:number){
 return Math.max(w,h) * 98 / (Math.hypot(w,h)||1) + '%'
}
