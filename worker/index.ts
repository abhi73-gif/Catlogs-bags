import handler from 'vinext/server/fetch-handler'

export default {
 async fetch(...args:Parameters<typeof handler.fetch>){
  const response=await handler.fetch(...args)
  const path=new URL(args[0].url).pathname
  const result=new Response(response.body,response)
  const h=result.headers
  h.set('X-Content-Type-Options','nosniff')
  h.set('Referrer-Policy','strict-origin-when-cross-origin')
  if(response.headers.get('content-type')?.includes('text/html')){
   h.append('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'")
   h.set('X-Frame-Options','DENY')
  }
  if(/^\/admin(?:\/|$)/i.test(path)){
   h.set('X-Robots-Tag','noindex, nofollow')
   h.set('Cache-Control','private, no-store')
  }
  return result
 }
}
