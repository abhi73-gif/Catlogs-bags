import {env} from 'cloudflare:workers'
import {initial,type Data,upgrade,publicItem} from '../../data'
export const dynamic='force-dynamic'
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private,no-store'}})
const key=/^[a-f0-9-]{36}\.(webp|mp4)$/
const base='/rest/v1/nq_catalog?id=eq.1'
const storage='/storage/v1/object/'
const bucket='nq-catalog'
const cookie='__Host-nq'
class ConfigError extends Error {}
function failure(error:unknown){
 const code=error instanceof ConfigError?error.message:'CATALOG_UNEXPECTED'
 console.error('Catalogue error',code)
 return json({error:code},503)
}
function clean(v?:string){return (v||'').trim().replace(/^["']|["']$/g,'').trim()}
async function remote(path:string,init:RequestInit={},auth=false){
 const url=clean(env.SUPABASE_URL).replace(/\/+$/,'')
 if(!url)throw new ConfigError('URL_MISSING')
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))throw new ConfigError('URL_INVALID')
 const apiKey=clean(auth?env.SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_SECRET_KEY)
 if(!apiKey)throw new ConfigError(auth?'PUBLISHABLE_KEY_MISSING':'SECRET_KEY_MISSING')
 if(!auth&&apiKey.startsWith('sb_publishable_'))throw new ConfigError('SECRET_KEY_WRONG_TYPE')
 const headers=new Headers(init.headers)
 headers.set('apikey',apiKey)
 if(!auth&&apiKey.startsWith('eyJ'))headers.set('Authorization','Bearer '+apiKey)
 let response:Response
 try{response=await fetch(url+path,{...init,headers,redirect:'manual'})}
 catch{throw new ConfigError('SUPABASE_UNREACHABLE')}
 if(response.status>=300&&response.status<400)throw new ConfigError('SUPABASE_REDIRECT')
 return response
}
function token(req:Request){return req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-nq=([^;]+)/)?.[1]}
async function authorized(req:Request){
 const jwt=token(req)
 if(!jwt||!clean(env.ADMIN_USER_ID))return false
 const res=await remote('/auth/v1/user',{headers:{Authorization:'Bearer '+jwt}},true)
 if(!res.ok)return false
 return (await res.json() as {id:string}).id===clean(env.ADMIN_USER_ID)
}
async function row(){
 const res=await remote(base+'&select=revision,data')
 if(!res.ok){
 const detail=await res.json().catch(()=>null) as {code?:string}|null
 const code=detail?.code
 throw new ConfigError(code==='PGRST205'||code==='42P01'?'TABLE_NOT_FOUND':code==='42501'?'DB_PERMISSION_DENIED':'DATABASE_HTTP_'+res.status)
 }
 const [value]=await res.json() as {revision:number,data:Data|null}[]
 if(!value)throw new ConfigError('ROW_1_NOT_VISIBLE')
 return {revision:value.revision,data:upgrade(value.data??initial)}
}
function loginResponse(jwt='',ttl=0){
 const r=json({})
 r.headers.set('Set-Cookie',cookie+'='+jwt+'; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age='+ttl)
 return r
}
export async function GET(req:Request){
 try{
 const params=new URL(req.url).searchParams
 const admin=params.has('studio')&&await authorized(req)
 if(params.has('studio')&&!admin)return params.has('media')?json({},404):json({admin:false})
 const {data,revision}=await row()
 const id=params.get('media')
 if(id!==null){
 if(!key.test(id)||(!admin&&!data.items.some(p=>p.visible&&(p.media.includes(id)||(p.feature&&p.heroPhoto===id)))))return json({},404)
 const file=await remote(storage+'authenticated/'+bucket+'/'+id)
 if(!file.ok)return json({},404)
 return new Response(file.body,{headers:{'Content-Type':id.endsWith('mp4')?'video/mp4':'image/webp','X-Content-Type-Options':'nosniff','Cache-Control':'private,no-store'}})
 }
 return json({data:admin?data:{...data,items:data.items.filter(p=>p.visible).map(publicItem)},admin,revision})
 }catch(e){return failure(e)}
}
// Enforce byte limits even when Content-Length is absent.
async function readBody(req:Request,limit:number){
 if(Number(req.headers.get('content-length'))>limit)return null
 const reader=req.body?.getReader()
 if(!reader)return new ArrayBuffer(0)
 const chunks:Uint8Array[]=[]
 let size=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  size+=value.byteLength
  if(size>limit){await reader.cancel();return null}
  chunks.push(value)
 }
 const bytes=new Uint8Array(size)
 let offset=0
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return bytes.buffer
}
export async function POST(req:Request){
 try{
 const u=new URL(req.url)
 if(req.headers.get('origin')!==u.origin||req.headers.get('x-nq')!=='1')return json({},403)
 if(u.searchParams.has('logout')){
 const jwt=token(req)
 if(jwt)await remote('/auth/v1/logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+jwt}},true).catch(()=>{})
 return loginResponse()
 }
 if(u.searchParams.has('login')){
 const input=await readBody(req,8192)
 if(!input)return json({},413)
 const {email,password}=JSON.parse(new TextDecoder().decode(input))??{}
 if(typeof email!=='string'||typeof password!=='string'||!email.trim()||!password)return json({},400)
 if(!clean(env.ADMIN_USER_ID))throw new ConfigError('ADMIN_USER_ID_MISSING')
 
 const result=await remote('/auth/v1/token?grant_type=password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:email.trim(),password})},true)
 if(result.status===429)return json({},429)
 if(result.status>=500)throw new ConfigError('AUTH_SERVICE_ERROR')
 if(!result.ok)return json({},401)
 const payload=await result.json() as {user:{id:string},access_token:string,expires_in:number}
 if(!payload.access_token||payload.user?.id!==clean(env.ADMIN_USER_ID))return json({},401)
 return loginResponse(payload.access_token,Math.min(3600,payload.expires_in))
 }
 if(!await authorized(req))return json({},401)
 const current=await row()
 const {data}=current
 if(u.searchParams.has('upload')){
 const b=await readBody(req,12582912)
 if(!b)return json({},413)
 const at=(n:number)=>String.fromCharCode(...new Uint8Array(b.slice(n,n+4)))

 const ext=at(0)==='RIFF'&&at(8)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(at(12))?'webp':b.byteLength>=24&&at(4)==='ftyp'&&req.headers.get('content-type')==='video/mp4'?'mp4':''
 if(!ext)return json({},415)
 const id=crypto.randomUUID()+'.'+ext
 const upload=await remote(storage+bucket+'/'+id,{method:'POST',headers:{'Content-Type':ext==='mp4'?'video/mp4':'image/webp'},body:b})
 if(!upload.ok)return json({},502)
 return json({id})
 }
 const body=await readBody(req,1500000)
 if(!body)return json({},413)
 const {data:next,revision}:{data:Data,revision:number}=JSON.parse(new TextDecoder().decode(body))??{}
 if(!next||!Array.isArray(next.items)||!Array.isArray(next.groups)||!next.groups.length||!next.groups.every(g=>typeof g==='string'&&g.trim())||typeof next.title!=='string'||typeof next.intro!=='string'||next.items.some(p=>!p||![p.id,p.code,p.name,p.info,p.stock].every(v=>typeof v==='string')||!p.name.trim()||!p.code.trim()||!next.groups.includes(p.group)||typeof p.visible!=='boolean'||typeof p.feature!=='boolean'||!Array.isArray(p.media)||p.media.length>12||p.media.some(m=>typeof m!=='string'||!key.test(m)&&!/^sample([0-9]|1[0-9]|2[0-8])$/.test(m)))||new Set(next.items.map(i=>i.code.toUpperCase())).size!==next.items.length)return json({},400)
 if(next.items.some(p=>
  (p.heroPhoto!==undefined && (typeof p.heroPhoto!=='string'||!key.test(p.heroPhoto)||!p.heroPhoto.endsWith('.webp'))) ||
  (p.heroRank!==undefined && (!Number.isSafeInteger(p.heroRank)||p.heroRank<1))
 ))return json({},400)
 if(new Set(next.items.map(p=>p.id)).size!==next.items.length)return json({},400)
 if(new Set(next.groups.map(g=>g.toLowerCase().trim())).size!==next.groups.length||next.groups.some(g=>g.trim().toLowerCase()==='all')||next.items.some(p=>
    (p.size!==undefined&&typeof p.size!=='string')||
    (p.rate!==undefined&&(typeof p.rate!=='string'||(p.rate!==''&&!/^\d{1,9}(\.\d{1,2})?$/.test(p.rate))))||
    (p.showRate!==undefined&&typeof p.showRate!=='boolean')))return json({},400)
 if(revision!==current.revision)return json({},409)
 const r=await remote(base+'&revision=eq.'+revision+'&select=revision',{method:'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({data:next,revision:revision+1})})
 if(!r.ok)return json({},502)
 if(!(await r.json() as unknown[]).length)return json({},409)
 const keep=new Set(next.items.flatMap(p=>p.heroPhoto?[...p.media,p.heroPhoto]:p.media))
 const prefixes=data.items.flatMap(p=>p.heroPhoto?[...p.media,p.heroPhoto]:p.media).filter(m=>key.test(m)&&!keep.has(m))
 if(prefixes.length)await remote(storage+bucket,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({prefixes})}).catch(()=>{})
 return json({revision:revision+1})
 }catch(e){return e instanceof SyntaxError?json({},400):failure(e)}
}
