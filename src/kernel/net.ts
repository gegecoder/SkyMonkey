export interface XhrRequest {
  requestId: string
  method: string
  url: string
  headers: Record<string, string>
  data?: unknown
  timeout?: number
  responseType?: string
  anonymous?: boolean
  withCredentials?: boolean
}

export interface XhrResult {
  status: number
  statusText: string
  responseHeaders: string
  finalUrl: string
  responseText: string
  responseBase64?: string
  mime: string
}

const active = new Map<string, AbortController>()

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

function buildBody(req: XhrRequest): BodyInit | undefined {
  const method = req.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD' || req.data === undefined || req.data === null) return undefined
  const data: unknown = req.data
  if (
    typeof data === 'string' ||
    data instanceof ArrayBuffer ||
    ArrayBuffer.isView(data) ||
    (typeof Blob !== 'undefined' && data instanceof Blob) ||
    (typeof FormData !== 'undefined' && data instanceof FormData) ||
    (typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams)
  ) {
    return data as BodyInit
  }
  if (typeof data === 'object') {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
      params.append(key, String(value))
    }
    return params.toString()
  }
  return String(data)
}

export async function performXhr(req: XhrRequest): Promise<XhrResult> {
  const controller = new AbortController()
  active.set(req.requestId, controller)

  let timedOut = false
  const timer =
    req.timeout && req.timeout > 0
      ? setTimeout(() => {
          timedOut = true
          controller.abort()
        }, req.timeout)
      : null

  try {
    const headers: Record<string, string> = {}
    for (const [key, value] of Object.entries(req.headers ?? {})) headers[key] = String(value)

    const response = await fetch(req.url, {
      method: req.method || 'GET',
      headers,
      body: buildBody(req),
      signal: controller.signal,
      credentials: req.anonymous ? 'omit' : req.withCredentials === false ? 'same-origin' : 'include',
      redirect: 'follow',
    })

    const buffer = await response.arrayBuffer()
    const mime = response.headers.get('content-type') ?? ''
    const binary = req.responseType === 'arraybuffer' || req.responseType === 'blob'
    const responseText = binary ? '' : new TextDecoder('utf-8').decode(buffer)
    const responseHeaders = [...response.headers.entries()]
      .map(([key, value]) => `${key}: ${value}`)
      .join('\r\n')

    return {
      status: response.status,
      statusText: response.statusText,
      responseHeaders,
      finalUrl: response.url,
      responseText,
      responseBase64: binary ? bytesToBase64(new Uint8Array(buffer)) : undefined,
      mime,
    }
  } catch (err) {
    if (timedOut) throw new Error('timeout')
    throw err
  } finally {
    if (timer) clearTimeout(timer)
    active.delete(req.requestId)
  }
}

export function abortXhr(requestId: string): void {
  const controller = active.get(requestId)
  if (controller) {
    controller.abort()
    active.delete(requestId)
  }
}
