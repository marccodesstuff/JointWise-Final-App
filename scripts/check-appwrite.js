// Simple Node script to check Appwrite reachability (health + basic DB checks)
// Run with: node ./scripts/check-appwrite.js

const fetch = require('node-fetch');
require('dotenv').config();

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
const apiKey = process.env.APPWRITE_API_KEY || null;

async function health() {
  const url = `${endpoint.replace(/\/+$/, '')}/health`;
  try {
    const headers = apiKey
      ? { 'X-Appwrite-Project': project, 'X-Appwrite-Key': apiKey }
      : { 'X-Appwrite-Project': project };

    const res = await fetch(url, { method: 'GET', headers });
    console.log('Health status:', res.status);
    // Print important headers for CORS debugging
    console.log('Response headers:');
    res.headers.forEach((v, k) => console.log(`${k}: ${v}`));
    const text = await res.text();
    console.log(text);
  } catch (err) {
    console.error('Health check failed:', err.message || err);
  }
}

async function testDb() {
  if (!project || !databaseId) {
    console.log('Skipping DB checks: PROJECT or DATABASE env vars missing');
    return;
  }

  const url = `${endpoint.replace(/\/+$/, '')}/databases/${databaseId}/collections`;
  try {
    const headers = apiKey
      ? { 'X-Appwrite-Project': project, 'X-Appwrite-Key': apiKey }
      : { 'X-Appwrite-Project': project };

    const res = await fetch(url, {
      method: 'GET',
      headers,
    });

    console.log('Collections list status:', res.status);
    console.log('Response headers:');
    res.headers.forEach((v, k) => console.log(`${k}: ${v}`));

    const json = await res.json().catch(() => null);
    console.log(json || 'No JSON response');
  } catch (err) {
    console.error('DB check failed:', err.message || err);
  }
}

(async () => {
  console.log('Using endpoint:', endpoint);
  await health();
  await testDb();
})();
