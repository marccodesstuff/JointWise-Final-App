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

async function checkFileDetails() {
  try {
    const fileIds = ['68f6b8147ecefe9ac869', '68f6b750ca580edbd065'];
    
    console.log('\n📋 Checking File Details\n');
    
    for (const fileId of fileIds) {
      console.log(`\nFile ID: ${fileId}`);
      try {
        const file = await storage.getFile(storageId, fileId);
        console.log('  ✓ Found!');
        console.log('    Name:', file.name);
        console.log('    MIME Type:', file.mimeType);
        console.log('    Size:', Math.round(file.sizeOriginal / 1024), 'KB');
        
        // Determine if it's PNG based on mime type
        const isPng = file.mimeType === 'image/png' || file.name.toLowerCase().endsWith('.png');
        const isDicom = file.mimeType === 'application/dicom' || file.name.toLowerCase().endsWith('.dcm');
        
        console.log('    Is PNG?', isPng);
        console.log('    Is DICOM?', isDicom);
        
      } catch (error) {
        console.log('  ✗ Not found:', error.message);
      }
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

checkFileDetails();
