import { NextResponse } from 'next/server';
import { Client, Functions } from 'node-appwrite';
import { appwriteConfig } from '../../../../lib/appwrite/config';

export async function POST(req: Request) {
  try {
    const apiKey = process.env.APPWRITE_API_KEY;
    const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
    const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '';
    const functionId = appwriteConfig.aiAnalysisFunctionId;
    const bucketId = appwriteConfig.storageId;

    if (!apiKey) {
      return NextResponse.json({ error: 'Missing APPWRITE_API_KEY' }, { status: 500 });
    }
    if (!projectId || !functionId) {
      return NextResponse.json({ error: 'Appwrite project/function not configured' }, { status: 500 });
    }

    const body = await req.json().catch(() => ({}));
    const { fileId, studyId, patientId } = body || {};
    if (!fileId || !studyId) {
      return NextResponse.json({ error: 'Missing fileId or studyId' }, { status: 400 });
    }

    const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
    const functions = new Functions(client);

    const payload = JSON.stringify({ fileId, studyId, patientId, bucketId });

    const execution = await functions.createExecution(
      functionId,
      payload,
      false // async
    );

    return NextResponse.json({ ok: true, executionId: execution.$id, status: execution.status });
  } catch (err: any) {
    console.error('API /inference/trigger error', err?.message || err);
    return NextResponse.json({ error: err?.message || 'Unexpected error' }, { status: 500 });
  }
}
