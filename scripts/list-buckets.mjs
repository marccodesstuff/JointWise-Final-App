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

async function listBuckets() {
  try {
    console.log('\n📦 Listing Storage Buckets');
    console.log('==========================\n');
    
    const buckets = await storage.listBuckets();
    
    console.log(`Found ${buckets.buckets.length} bucket(s):\n`);
    
    buckets.buckets.forEach((bucket, idx) => {
      console.log(`Bucket ${idx + 1}:`);
      console.log(`  Name: ${bucket.name}`);
      console.log(`  ID: ${bucket.$id}`);
      console.log(`  Enabled: ${bucket.enabled}`);
      console.log(`  File Security: ${bucket.fileSecurity}`);
      console.log('');
    });
    
    if (buckets.buckets.length > 0) {
      console.log('\n💡 Update your .env file with the correct bucket ID:');
      console.log(`   NEXT_PUBLIC_APPWRITE_STORAGE_ID=${buckets.buckets[0].$id}`);
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

listBuckets();
