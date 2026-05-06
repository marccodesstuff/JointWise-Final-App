import { NextResponse } from 'next/server';

export async function GET(req: Request) {
  try {
    if (!process.env.APPWRITE_API_KEY) {
      return NextResponse.json({ error: 'missing APPWRITE_API_KEY' }, { status: 500 });
    }

    const fileId = new URL(req.url).searchParams.get('fileId');
    if (!fileId) {
      return NextResponse.json({ error: 'missing fileId' }, { status: 400 });
    }

    const width = new URL(req.url).searchParams.get('width') || '200';
    const height = new URL(req.url).searchParams.get('height') || '200';
    const quality = new URL(req.url).searchParams.get('quality') || '80';

    const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
    const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '';
    const bucketId = process.env.NEXT_PUBLIC_APPWRITE_STORAGE_ID || '';
    const apiKey = process.env.APPWRITE_API_KEY;

    if (!projectId || !bucketId) {
      return NextResponse.json(
        { error: 'Appwrite config missing', details: 'Ensure NEXT_PUBLIC_APPWRITE_PROJECT_ID and NEXT_PUBLIC_APPWRITE_STORAGE_ID are set' },
        { status: 500 }
      );
    }

    // Build the preview URL
    const cleanEndpoint = endpoint.replace(/\/v1\/?$/, '');
    const previewUrl = `${cleanEndpoint}/v1/storage/buckets/${encodeURIComponent(bucketId)}/files/${encodeURIComponent(fileId)}/preview?width=${width}&height=${height}&quality=${quality}`;

    // Fetch the image with authentication
    const response = await fetch(previewUrl, {
      headers: {
        'X-Appwrite-Project': projectId,
        'X-Appwrite-Key': apiKey,
      },
    });

    if (!response.ok) {
      // Handle Not Found separately (e.g., wrong fileId / file deleted)
      if (response.status === 404) {
        // Return a lightweight 404 without dumping Appwrite error body
        return new NextResponse('Not Found', { status: 404 });
      }
      const errorText = await response.text().catch(() => '');
      console.error('Failed to fetch image from Appwrite:', response.status, errorText?.slice(0, 300));
      return NextResponse.json(
        { error: 'Failed to fetch image', status: response.status },
        { status: response.status }
      );
    }

    // Get the image data
    const imageBuffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'image/jpeg';

    // Return the image directly
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err: any) {
    console.error('API /thumbnail error', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Unexpected error' }, { status: 500 });
  }
}