#!/usr/bin/env node

import { Client, Storage } from 'node-appwrite';
import { readFileSync } from 'fs';

// Manually load .env.local
const envLocal = readFileSync('.env.local', 'utf-8');
const apiKey = envLocal.split('\n').find(line => line.startsWith('APPWRITE_API_KEY='))?.split('=')[1]?.trim();

// Load .env
const env = readFileSync('.env', 'utf-8');
const envVars = {};
env.split('\n').forEach(line => {
  if (line && !line.startsWith('#')) {
    const [key, ...valueParts] = line.split('=');
    if (key) envVars[key.trim()] = valueParts.join('=').trim();
  }
});

const client = new Client()
  .setEndpoint(envVars.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1')
  .setProject(envVars.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '')
  .setKey(apiKey);

const storage = new Storage(client);
const storageId = envVars.NEXT_PUBLIC_APPWRITE_STORAGE_ID;

async function checkFiles() {
  try {
    console.log('\n🔍 Checking File Status');
    console.log('========================\n');
    console.log('Storage Bucket ID:', storageId);
    
    // Try to get specific files
    const fileIds = ['68f6b750ca580edbd065', '68f6b8147ecefe9ac869'];
    
    for (const fileId of fileIds) {
      console.log(`\n📄 Checking file: ${fileId}`);
      try {
        const file = await storage.getFile(storageId, fileId);
        console.log('  ✓ File exists!');
        console.log('    Name:', file.name);
        console.log('    Size:', Math.round(file.sizeOriginal / 1024), 'KB');
        console.log('    Type:', file.mimeType);
        
        // Try to get view URL
        const viewUrl = `${envVars.NEXT_PUBLIC_APPWRITE_ENDPOINT.replace(/\/v1\/?$/, '')}/v1/storage/buckets/${storageId}/files/${fileId}/view`;
        console.log('    View URL:', viewUrl);
        
        // Try to get preview URL
        const previewUrl = `${envVars.NEXT_PUBLIC_APPWRITE_ENDPOINT.replace(/\/v1\/?$/, '')}/v1/storage/buckets/${storageId}/files/${fileId}/preview?width=300&height=200`;
        console.log('    Preview URL:', previewUrl);
        
      } catch (error) {
        console.log('  ❌ File does not exist or cannot be accessed');
        console.log('     Error:', error.message);
      }
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
  }
}

checkFiles();
