function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Proxy remote favicon/image bytes (avoids browser CORS on web). */
export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const url = incoming.searchParams.get('url')?.trim() ?? '';
  if (!url || !isHttpUrl(url)) {
    return Response.json({ error: 'invalid_url' }, { status: 400 });
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: 'image/*,*/*' },
      redirect: 'follow',
    });
    if (!response.ok) {
      return Response.json({ error: 'fetch_failed' }, { status: 502 });
    }
    const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
    if (contentType.includes('text/html')) {
      return Response.json({ error: 'not_image' }, { status: 502 });
    }
    const bytes = await response.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > 2_000_000) {
      return Response.json({ error: 'invalid_image' }, { status: 502 });
    }
    return new Response(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch {
    return Response.json({ error: 'fetch_failed' }, { status: 502 });
  }
}
