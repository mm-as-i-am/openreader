type ProxyPayload = {
  status: number;
  body: string;
  etag: string | null;
  lastModified: string | null;
  finalUrl: string;
};

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const url = incoming.searchParams.get('url')?.trim() ?? '';
  if (!url || !isHttpUrl(url)) {
    return Response.json({ error: 'invalid_url' }, { status: 400 });
  }

  const etag = incoming.searchParams.get('etag');
  const lastModified = incoming.searchParams.get('lastModified');

  const headers: Record<string, string> = {
    Accept:
      'text/html,application/xhtml+xml,application/rss+xml,application/atom+xml,application/xml,text/xml,*/*',
  };
  if (etag) headers['If-None-Match'] = etag;
  if (lastModified) headers['If-Modified-Since'] = lastModified;

  try {
    const response = await fetch(url, { headers, redirect: 'follow' });
    const body = await response.text();
    const payload: ProxyPayload = {
      status: response.status,
      body,
      etag: response.headers.get('etag'),
      lastModified: response.headers.get('last-modified'),
      finalUrl: response.url || url,
    };
    return Response.json(payload);
  } catch {
    return Response.json({ error: 'fetch_failed' }, { status: 502 });
  }
}
