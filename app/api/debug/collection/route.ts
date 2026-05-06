import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    if (!process.env.APPWRITE_API_KEY) return NextResponse.json({ error: 'missing APPWRITE_API_KEY' }, { status: 500 });
    const urlObj = new URL(req.url);
    const queryCollectionId = urlObj.searchParams.get('collectionId');
    const endpoint = (process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1').replace(/\/v1\/?$/, '');
    const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || '';
    const collectionId = queryCollectionId || process.env.NEXT_PUBLIC_APPWRITE_PATIENTS_COLLECTION_ID || '';
    const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '';

    const url = `${endpoint}/v1/databases/${encodeURIComponent(databaseId)}/collections/${encodeURIComponent(collectionId)}`;

    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Appwrite-Key': process.env.APPWRITE_API_KEY || '',
        'X-Appwrite-Project': projectId
      }
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json({ error: data?.message || `Appwrite error ${res.status}`, raw: data }, { status: res.status });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err: any) {
    console.error('API /debug/collection error', err);
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
