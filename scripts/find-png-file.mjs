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

async function findPngFile() {
  try {
    // The PNG file ID from the screenshot appears to be: 68f6b8147ecefe9ac869.png
    const pngFileId = '68f6b8147ecefe9ac869.png';
    
    console.log('\n🔍 Looking for PNG file\n');
    console.log('Trying file ID:', pngFileId);
    
    try {
      const file = await storage.getFile(storageId, pngFileId);
      console.log('\n✅ FOUND THE PNG FILE!');
      console.log('  File ID:', file.$id);
      console.log('  Name:', file.name);
      console.log('  MIME Type:', file.mimeType);
      console.log('  Size:', Math.round(file.sizeOriginal / 1024), 'KB');
      console.log('\n📝 This PNG file ID needs to be added to the study\'s fileIds array!');
      
    } catch (error) {
      console.log('✗ Not found with ID:', pngFileId);
      console.log('Error:', error.message);
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

findPngFile();
