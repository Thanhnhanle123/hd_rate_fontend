import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../server.js'

async function withServer(t, fetchImpl, run, env={PROXY_SECRET:'test-secret-32-characters-long-value'}) {
  const server=createApp({env,fetchImpl})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  return run('http://127.0.0.1:'+server.address().port)
}

test('static index and pricing pages are served',async t=>{
  await withServer(t,()=>{throw Error('unexpected upstream')}, async base=>{
    const response=await fetch(base)
    assert.equal(response.status,200)
    assert.match(await response.text(),/HD Rate Pro/)
    assert.equal((await fetch(base+'/pricing.html')).status,200)
    assert.equal((await fetch(base+'/assets/app.js')).status,200)
    assert.equal((await fetch(base+'/server.js')).status,404)
    assert.equal((await fetch(base+'/healthz')).status,200)
  })
})

test('public API forwards path and query to backend',async t=>{
  await withServer(t,async(url,opts)=>{
    assert.equal(url.href,'https://hd-rate.onrender.com/api/public/plans?x=1')
    assert.equal(opts.headers.get('x-HD-proxy'),'test-secret-32-characters-long-value')
    return Response.json({plans:[]})
  },async base=>{
    const result=await fetch(base+'/api/public/plans?x=1',{headers:{'x-HD-proxy':'fake'}})
    assert.equal(result.status,200)
    assert.deepEqual(await result.json(),{plans:[]})
    assert.equal(result.headers.get('cache-control'),'no-store')
  })
})

test('login forwards body and both cookies securely',async t=>{
  await withServer(t,async(url,opts)=>{
    assert.equal(url.href,'https://hd-rate.onrender.com/api/auth/login')
    assert.equal(opts.method,'POST')
    assert.deepEqual(await new Response(ReadableStream.from(opts.body)).json(),{email:'test@example.com',password:'dummy'})
    const headers=new Headers()
    headers.append('set-cookie','session=test; Domain=hd-rate.onrender.com; HttpOnly; Secure; Path=/')
    headers.append('set-cookie','other=1; Path=/')
    return Response.json({ok:true},{headers})
  },async base=>{
    const result=await fetch(base+'/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'test@example.com',password:'dummy'})})
    assert.equal(result.status,200)
    assert.deepEqual(result.headers.getSetCookie(),['session=test; HttpOnly; Secure; Path=/','other=1; Path=/'])
  })
})

test('authenticated requests preserve cookie and status',async t=>{
  await withServer(t,async(url,opts)=>{
    assert.equal(opts.headers.get('cookie'),'session=test')
    return Response.json({error:'Unauthorized'},{status:401})
  },async base=>{
    assert.equal((await fetch(base+'/api/auth/me',{headers:{cookie:'session=test'}})).status,401)
  })
})

test('missing secret and backend errors return JSON',async t=>{
  await withServer(t,()=>{throw Error('not reachable')},async base=>{
    const r=await fetch(base+'/api/auth/me')
    assert.equal(r.status,502)
    assert.equal(typeof (await r.json()).error,'string')
  })
  await withServer(t,()=>{throw Error('must not call')},async base=>{
    assert.equal((await fetch(base+'/api/auth/me')).status,503)
  },{})
})

test('cross-site mutation is rejected',async t=>{
  await withServer(t,()=>{throw Error('must not call')},async base=>{
    assert.equal((await fetch(base+'/api/auth/login',{method:'POST',headers:{'sec-fetch-site':'cross-site'}})).status,403)
  })
})
