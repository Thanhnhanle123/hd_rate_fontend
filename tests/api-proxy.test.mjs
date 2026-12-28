import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const source = await readFile(new URL('../functions/api/[[path]].js', import.meta.url), 'utf8')
const { onRequest } = await import('data:text/javascript,' + encodeURIComponent(source))
const env = { PROXY_SECRET: 'test-only-secret', API_ORIGIN: 'https://old.example.com' }

test('Public plans use the new backend and preserve query parameters', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://hd-rate.onrender.com/api/public/plans?test=1')
    assert.equal(options.method, 'GET')
    assert.equal(options.body, undefined)
    assert.equal(options.headers.get('x-hd-proxy'), env.PROXY_SECRET)
    return Response.json({ plans: [] })
  })
  const response = await onRequest({request: new Request('https://frontend.example.com/api/public/plans?test=1'), env})
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {plans: []})
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('Login preserves POST body and forwards session cookie from backend', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://hd-rate.onrender.com/api/auth/login')
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.get('content-type'), 'application/json')
    assert.equal(options.headers.get('x-hd-proxy'), env.PROXY_SECRET)
    assert.deepEqual(await new Response(options.body).json(), {email:'test@example.com',password:'dummy'})
    return Response.json({ok:true}, {headers:{'set-cookie':'session=test; Path=/; HttpOnly; Secure'}})
  })
  const response = await onRequest({request: new Request('https://frontend.example.com/api/auth/login', {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:'test@example.com',password:'dummy'})}), env})
  assert.equal(response.status, 200)
  assert.match(response.headers.get('set-cookie'), /session=test/)
})

test('Authenticated request forwards cookie and upstream error status', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://hd-rate.onrender.com/api/auth/me')
    assert.equal(options.headers.get('cookie'), 'session=test')
    return Response.json({error:'Unauthorized'}, {status:401})
  })
  const response = await onRequest({request: new Request('https://frontend.example.com/api/auth/me',{headers:{cookie:'session=test'}}), env})
  assert.equal(response.status, 401)
})

test('Missing secret does not send a request', async t => {
  t.mock.method(globalThis, 'fetch', () => { throw Error('Must not call backend') })
  const response = await onRequest({request: new Request('https://frontend.example.com/api/auth/me'), env: {}})
  assert.equal(response.status, 503)
})

test('Backend network failure returns a JSON 502', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw Error('offline') })
  const response = await onRequest({request: new Request('https://frontend.example.com/api/auth/me'), env})
  assert.equal(response.status, 502)
  assert.equal(typeof (await response.json()).error, 'string')
})
