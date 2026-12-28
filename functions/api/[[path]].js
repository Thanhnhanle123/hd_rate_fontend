export async function onRequest ({ request, env }) {
  if (!env.API_ORIGIN || !env.PROXY_SECRET)
    return new Response(
      JSON.stringify({ error: 'Chưa cấu hình kết nối API' }),
      {
        status: 503,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store'
        }
      }
    )
  const original = new URL(request.url),
    base = new URL(env.API_ORIGIN)
  if (base.protocol !== 'https:')
    return new Response('Invalid API configuration', { status: 503 })
  const url = new URL(original.pathname + original.search, base.origin),
    headers = new Headers()
  for (const key of [
    'content-type',
    'cookie',
    'origin',
    'user-agent',
    'accept'
  ])
    if (request.headers.has(key)) headers.set(key, request.headers.get(key))
  headers.set('x-hd-proxy', env.PROXY_SECRET)
  try {
    const response = await fetch(url, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
      redirect: 'manual'
    })
    const output = new Headers(response.headers)
    output.set('Cache-Control', 'no-store')
    output.delete('content-encoding')
    output.delete('content-length')
    return new Response(response.body, {
      status: response.status,
      headers: output
    })
  } catch {
    return new Response(
      JSON.stringify({ error: 'Backend chưa sẵn sàng; thử lại sau' }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store'
        }
      }
    )
  }
}
