export async function GET(request: Request) {
  const incoming = new URL(request.url);
  const query = incoming.searchParams.get('query')?.trim() ?? '';
  if (query.length < 2) {
    return Response.json({ results: [] }, { status: 400 });
  }

  const upstream = new URL('https://cloud.feedly.com/v3/search/feeds');
  upstream.searchParams.set('query', query);
  upstream.searchParams.set(
    'count',
    incoming.searchParams.get('count') ?? '20'
  );
  const locale = incoming.searchParams.get('locale');
  if (locale) {
    upstream.searchParams.set('locale', locale);
  }

  const response = await fetch(upstream.toString(), {
    headers: { Accept: 'application/json' },
  });

  const body = await response.text();
  return new Response(body, {
    status: response.status,
    headers: {
      'Content-Type': response.headers.get('Content-Type') ?? 'application/json',
    },
  });
}
