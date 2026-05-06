#!/usr/bin/env node

import { readFileSync } from 'fs';

// Load .env
const env = readFileSync('.env', 'utf-8');
const envVars = {};
env.split('\n').forEach(line => {
  if (line && !line.startsWith('#')) {
    const [key, ...valueParts] = line.split('=');
    if (key) envVars[key.trim()] = valueParts.join('=').trim();
  }
});

const fileId = '68f6b8147ecefe9ac869_png';
const endpoint = envVars.NEXT_PUBLIC_APPWRITE_ENDPOINT.replace(/\/v1\/?$/, '');
const bucketId = envVars.NEXT_PUBLIC_APPWRITE_STORAGE_ID;

// Build preview URL
const previewUrl = `${endpoint}/v1/storage/buckets/${encodeURIComponent(bucketId)}/files/${encodeURIComponent(fileId)}/preview?width=300&height=200&quality=80&output=jpg`;

console.log('\n📸 Testing Preview URL Generation');
console.log('=================================\n');
console.log('File ID:', fileId);
console.log('Endpoint:', endpoint);
console.log('Bucket ID:', bucketId);
console.log('\n🌐 Generated Preview URL:');
console.log(previewUrl);
console.log('\n💡 Try opening this URL in your browser to see if the image loads.');
console.log('   If it returns 401/403, check the bucket permissions in Appwrite Console.');
console.log('   The bucket needs to allow "Any" role to have "read" permission for file previews to work.');
