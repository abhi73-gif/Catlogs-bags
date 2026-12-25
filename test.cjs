const ts=require('typescript'),fs=require('fs'),assert=require('node:assert/strict')
const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEY:'secret',SUPABASE_PUBLISHABLE_KEY:'publishable',ADMIN_USER_ID:'owner'}
let record={revision:0,data:null},files=new Map(),cookie=''
global.fetch=async(url,{headers,method,body,redirect})=>{
 assert.equal(redirect,'manual')
 const p=new URL(url).pathname
 assert.equal(headers.get('apikey'),p.includes('/auth/')?'publishable':'secret')
 if(p.endsWith('/token'))return Response.json({user:{id:'owner'},access_token:'valid',expires_in:3600})
 if(p.endsWith('/user'))return Response.json({id:headers.get('authorization')==='Bearer valid'?'owner':'other'})
 if(p.endsWith('nq_catalog')){
 if(method==='PATCH')record=JSON.parse(body)
 return Response.json([record])
 }
 let id=p.split('/').pop()
 if(method==='POST')files.set(id,body)
 if(method==='DELETE')JSON.parse(body).prefixes.forEach(k=>files.delete(k))
 return new Response(files.get(id))
}
function load(path){const out={};new Function('exports','require',ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(out,id=>id==='cloudflare:workers'?{env}:load('app/data.ts'));return out}
const {POST,GET}=load('app/api/catalog/route.ts')
const origin='https://example.org',url=origin+'/api/catalog'
const post=(q='',body='')=>POST(new Request(url+q,{method:'POST',headers:{origin,cookie,'x-nq':'1'},body}))
const read=async()=> (await GET(new Request(url,{headers:{cookie}}))).json()
;(async()=>{
assert.equal((await post('?upload')).status,401)
const login=await post('?login',JSON.stringify({email:'test@example.org',password:'test'}))
assert.match(login.headers.get('set-cookie'),/HttpOnly/)
cookie=login.headers.get('set-cookie').split(';')[0]
const studio=async()=> (await GET(new Request(url+'?studio',{headers:{cookie}}))).json()
const {data,revision,admin}=await studio();assert(admin);assert.equal(data.items.length,29)
const {id}=await (await post('?upload',fs.readFileSync('public/bags.webp'))).json()
assert(files.has(id))
assert.equal((await post('?upload','RIFF0000WEBP')).status,415)
assert.equal((await post('?login','x'.repeat(8193))).status,413)
assert.equal((await POST(new Request(url,{method:'POST',headers:{origin:'https://other.example',cookie,'x-nq':'1'}}))).status,403)
assert.equal((await post('', '{')).status,400)
Object.assign(data.items[0],{media:[id],visible:false})
Object.assign(data.items[1],{rate:'100',showRate:false})
const save=()=>post('',JSON.stringify({data,revision}))
assert.equal((await save()).status,200)
assert.equal((await save()).status,409)
const publicView=await read()
assert.equal(publicView.admin,false)
assert.equal(publicView.data.items.length,28)
assert(!('rate' in publicView.data.items[0]))
assert.equal((await studio()).data.items[1].rate,'100')
assert.equal((await GET(new Request(url+'?studio&media='+id,{headers:{cookie}}))).status,200)
cookie='__Host-nq=other'
assert.deepEqual(await studio(),{admin:false})
assert.equal((await GET(new Request(url+'?studio&media='+id,{headers:{cookie}}))).status,404)
assert.equal((await save()).status,401)
const customer=(await read()).data
assert.equal(customer.items.length,28)
assert(!('rate' in customer.items[0]))
assert.equal((await GET(new Request(url+'?media='+id))).status,404)
cookie=''
env.SUPABASE_URL=' "https://test.supabase.co/" '
assert.equal((await read()).data.items.length,28)
env.SUPABASE_SECRET_KEY=''
assert.equal((await read()).error,'SECRET_KEY_MISSING')
env.SUPABASE_SECRET_KEY='secret'
global.fetch=async()=>new Response('{}',{status:401})
assert.equal((await read()).error,'DATABASE_HTTP_401')
global.fetch=async()=>Response.json([])
assert.equal((await read()).error,'ROW_1_NOT_VISIBLE')
global.fetch=async()=>new Response(null,{status:302})
assert.equal((await read()).error,'SUPABASE_REDIRECT')
global.fetch=async()=>{throw new Error('network')}
assert.equal((await read()).error,'SUPABASE_UNREACHABLE')
console.log('Simulated Supabase checks passed')
})()
