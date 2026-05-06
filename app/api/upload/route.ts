import { NextResponse } from 'next/server';

export const config = {
  api: {
    bodyParser: false,
  },
};

export async function POST(req: Request) {
  try {
    if (!process.env.APPWRITE_API_KEY) return NextResponse.json({ error: 'missing APPWRITE_API_KEY' }, { status: 500 });

    const formData = await req.formData();
    const files = formData.getAll('files') as File[];
    const metadataJson = formData.get('metadata') as string | null;
    const metadata = metadataJson ? JSON.parse(metadataJson) : {};

    if (!files || files.length === 0) return NextResponse.json({ error: 'no files' }, { status: 400 });

    const endpoint = (process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1').trim().replace(/\/v1\/?$/, '');
    const bucketId = (process.env.NEXT_PUBLIC_APPWRITE_STORAGE_ID || '').trim();
    const projectId = (process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '').trim();

  const results: any[] = [];

    for (const file of files) {
      // create a new FormData for Appwrite
      const out = new FormData();
      // Append file blob; file.name is available on the File object
      out.append('file', file, (file as any).name || 'upload.bin');
      // Appwrite expects a fileId param; use 'unique()' to let Appwrite generate an id
      out.append('fileId', 'unique()');

      // Forward to Appwrite Storage
      const url = `${endpoint}/v1/storage/buckets/${encodeURIComponent(bucketId)}/files`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'X-Appwrite-Key': process.env.APPWRITE_API_KEY || '',
          'X-Appwrite-Project': projectId
        },
        body: out as any
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error('Appwrite storage upload error', { status: res.status, data });
        return NextResponse.json({ error: data?.message || `upload failed ${res.status}`, raw: data }, { status: res.status });
      }

      results.push(data);

      // If this is a DICOM file, trigger Appwrite Function to convert to PNG
      try {
        const filename = (file as any).name || '';
        const isDicom = filename.toLowerCase().endsWith('.dcm') || filename.toLowerCase().endsWith('.dicom');
        const functionId = (process.env.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID || '').trim();

        console.log('🔍 DICOM Check:', { filename, isDicom, functionId, hasFunctionId: !!functionId });

        if (isDicom && functionId) {
          console.log('🚀 Triggering DICOM to PNG conversion for file:', data.$id);
          
          // Appwrite Functions expect the payload in the "body" field, not as direct JSON body
          const payload = {
            fileId: data.$id,
            bucketId: bucketId,
            endpoint: endpoint,
            projectId: projectId,
            studyId: metadata.studyId || null,  // Pass study ID so conversion can update database
            webappUrl: process.env.NEXT_PUBLIC_WEBAPP_URL || 'http://localhost:3000'  // Webapp URL for API callback
          };

          // For Appwrite Functions, wrap the payload in a "body" field
          const body = JSON.stringify({
            body: JSON.stringify(payload),  // Double stringify: outer for HTTP, inner for function
            async: false  // Wait for execution to complete
          });

          // Use Appwrite Functions execution endpoint
          const fnUrl = `${endpoint}/v1/functions/${encodeURIComponent(functionId)}/executions`;
          console.log('📡 Function URL:', fnUrl);
          console.log('📦 Payload:', payload);
          
          // Fire-and-forget; we don't want to block user upload
          fetch(fnUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Appwrite-Key': process.env.APPWRITE_API_KEY || '',
              'X-Appwrite-Project': projectId
            },
            body
          }).then(res => {
            if (!res.ok) return res.text().then(t => console.error('❌ Failed to invoke convert function', res.status, t));
            return res.json().then(j => console.log('✅ Convert function invoked successfully:', j));
          }).catch(err => console.error('❌ Error invoking convert function', err));
        } else {
          console.log('⏭️  Skipping DICOM conversion:', { isDicom, hasFunctionId: !!functionId });
        }
      } catch (e) {
        console.error('Error triggering DICOM conversion function', e);
      }
    }

    return NextResponse.json({ files: results }, { status: 201 });
  } catch (err: any) {
    console.error('API /upload error', err);
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
