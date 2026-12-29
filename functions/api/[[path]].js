const API_ORIGIN = 'https://hd-rate.onrender.com'
const PROXY_SECRET = ''
export async function onRequest ({ request }) {
  if (!PROXY_SECRET)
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
  const original = new URL(request.url)
  const url = new URL(API_ORIGIN)
  url.pathname = original.pathname
  url.search = original.search
  const headers = new Headers()
  for (const key of [
    'content-type',
    'cookie',
    'origin',
    'user-agent',
    'accept'
  ])
    if (request.headers.has(key)) headers.set(key, request.headers.get(key))
  headers.set('x-hd-proxy', PROXY_SECRET)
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
