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

async function findFileInBuckets() {
  try {
    console.log('\n🔍 Finding PNG File Across All Buckets');
    console.log('=======================================\n');
    
    const fileId = '68f6b8147ecefe9ac869_png';
    const bucketIds = [
      'jointwise-models',
      'jointwise-ground-truths',
      'jointwise-medical-images',
      'jointwise-model-outputs'
    ];
    
    console.log(`Looking for file ID: ${fileId}\n`);
    
    for (const bucketId of bucketIds) {
      console.log(`Checking bucket: ${bucketId}...`);
      try {
        const file = await storage.getFile(bucketId, fileId);
        console.log(`  ✅ FOUND IN THIS BUCKET!`);
        console.log(`     Name: ${file.name}`);
        console.log(`     MIME: ${file.mimeType}`);
        console.log(`     Size: ${Math.round(file.sizeOriginal / 1024)} KB`);
        console.log(`\n💡 The correct bucket ID is: ${bucketId}`);
        console.log(`   Update your .env file:`);
        console.log(`   NEXT_PUBLIC_APPWRITE_STORAGE_ID=${bucketId}`);
        return;
      } catch (error) {
        console.log(`  ✗ Not in this bucket`);
      }
    }
    
    console.log(`\n❌ File not found in any bucket!`);
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
  }
}

findFileInBuckets();
