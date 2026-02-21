import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) return NextResponse.json({ error: 'URL required' }, { status: 400 });

  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await res.text();

    const getMeta = (prop: string) => {
      const match = html.match(new RegExp(`<meta.*?property=["']${prop}["'].*?content=["'](.*?)["']`, 'i')) 
                 || html.match(new RegExp(`<meta.*?name=["']${prop}["'].*?content=["'](.*?)["']`, 'i'));
      return match ? match[1] : null;
    };

    const title = html.match(/<title>(.*?)<\/title>/i)?.[1] || getMeta('og:title') || 'Untitled';
    const image = getMeta('og:image') || getMeta('twitter:image') || '';
    
    return NextResponse.json({ title, image });
  } catch (e) {
    return NextResponse.json({ error: 'Failed to scrape' }, { status: 500 });
  }
}
