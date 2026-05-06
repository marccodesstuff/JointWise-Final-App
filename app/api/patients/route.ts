import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}

export async function POST(req: Request) {
  try {
    // Validate required environment variables
    const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
    const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
    const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
    const collectionId = process.env.NEXT_PUBLIC_APPWRITE_PATIENTS_COLLECTION_ID;
    const apiKey = process.env.APPWRITE_API_KEY;
    if (!endpoint || !projectId || !databaseId || !collectionId || !apiKey) {
      return NextResponse.json({ error: "Missing Appwrite environment variables" }, { status: 500 });
    }

    let payload;
    try {
      payload = await req.json();
    } catch (err) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    if (!payload || !payload.name) {
      return NextResponse.json({ error: 'Missing required patient fields (name is required)' }, { status: 400 });
    }

    // Whitelist payload fields
    const patientData = {
      name: payload.name,
      dob: payload.dob,
      gender: payload.gender,
      // ...add other required fields here...
    };

    let appwriteRes, rawText;
    try {
      appwriteRes = await fetch(`${endpoint}/v1/databases/${databaseId}/collections/${collectionId}/documents`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Appwrite-Project": projectId,
          "X-Appwrite-Key": apiKey,
        },
        body: JSON.stringify({ data: patientData }),
      });
      rawText = await appwriteRes.text();
    } catch (err) {
      return NextResponse.json({ error: "Appwrite request failed", details: String(err) }, { status: 502 });
    }

    // Always return valid JSON, even for errors
    let data;
    try {
      data = JSON.parse(rawText);
    } catch (err) {
      return NextResponse.json({ error: "Appwrite response not JSON", raw: rawText }, { status: 502 });
    }

    if (!appwriteRes.ok) {
      return NextResponse.json({ error: "Appwrite error", details: data }, { status: appwriteRes.status });
    }

    // Success: return created patient document
    return NextResponse.json(data, { status: 201 });
  } catch (err: any) {
    console.error('API /patients error', err);
    const message = err?.message || String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
