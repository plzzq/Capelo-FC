import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get('url');
  if (!url) return new NextResponse('missing url', { status: 400 });

  // Only allow api-sports.io and wikipedia images
  const allowed = ['media.api-sports.io', 'upload.wikimedia.org'];
  let parsed: URL;
  try { parsed = new URL(url); } catch { return new NextResponse('invalid url', { status: 400 }); }
  if (!allowed.some(h => parsed.hostname === h)) {
    return new NextResponse('forbidden', { status: 403 });
  }

  const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!resp.ok) return new NextResponse('upstream error', { status: resp.status });

  const blob = await resp.arrayBuffer();
  return new NextResponse(blob, {
    headers: {
      'Content-Type': resp.headers.get('content-type') ?? 'image/png',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800',
    },
  });
}
