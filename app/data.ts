export const groups=['Work bags','Travel','Jute & carry','Office','Gifts','Events']
const ranges=['Conference Bag|M.R. Bag|Brief Case|Portfolio Bag|Laptop Bag','Travelling Bag|Overnighter Bag|Trolley Bag','Jute Bag|Carry Bags','Conference File Folder|Cheque Book Folder|Ticket Folder|Organiser|Card Holder|Visiting Card Holder|ATM Card Holder','Mug|Medal|Wooden Items|Gents Wallet|Leather Key Chain|Ball Pens','Balloons|Caps|Demo Tent|Garden Umbrella|T-Shirt|Lanyard (Dori)']
export type Item={size?:string,rate?:string,showRate?:boolean,id:string,name:string,group:string,code:string,info:string,stock:string,media:string[],feature:boolean,visible:boolean}
export type Data={edition?:number,groups:string[],items:Item[],title:string,intro:string}
export const initial:Data={groups,title:'Bags that mean business.',intro:'Bags, jute totes and business gifts from Karol Bagh, New Delhi. Shortlist your favourites and enquire directly with Diwakar.',items:ranges.flatMap((s,j)=>s.split('|').map((name,k)=>{
 const photo=['Conference Bag','Jute Bag','Travelling Bag','Mug'].indexOf(name)
 return {name,id:'p'+j+'-'+k,code:'NQ-'+(j+1)+'0'+(k+1),group:groups[j],info:'',stock:'Check availability',feature:photo>=0,visible:true,media:photo>=0?['sample'+photo]:[]}
})).sort((a,b)=>Number(b.feature)-Number(a.feature)||a.media.join().localeCompare(b.media.join()))}

export function upgrade(source:Data):Data{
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
 return showRate===true&&rate?{...base,rate,showRate:true}:base
}
