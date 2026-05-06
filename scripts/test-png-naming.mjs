#!/usr/bin/env node

/**
 * Script to test the DICOM to PNG conversion with predictable file IDs
 * 
 * Usage: node scripts/test-png-naming.mjs <dicomFileId>
 */

import { Client, Storage } from 'node-appwrite';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const bucketId = process.env.NEXT_PUBLIC_APPWRITE_STORAGE_ID;

if (!projectId || !apiKey) {
  console.error('❌ Missing environment variables');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

const storage = new Storage(client);

const dicomFileId = process.argv[2];

if (!dicomFileId) {
  console.error('Usage: node scripts/test-png-naming.mjs <dicomFileId>');
  process.exit(1);
}

async function main() {
  try {
    // Predict what the PNG file ID should be
    const expectedPngFileId = `${dicomFileId}_png`;
    
    console.log(`\n📋 Testing PNG File Naming Convention\n`);
    console.log(`DICOM File ID: ${dicomFileId}`);
    console.log(`Expected PNG File ID: ${expectedPngFileId}`);
    console.log(`Expected PNG Filename: ${dicomFileId}.png\n`);
    
    // Check if DICOM file exists
    console.log('🔍 Checking DICOM file...');
    try {
      const dicomFile = await storage.getFile(bucketId, dicomFileId);
      console.log(`✅ DICOM file exists: ${dicomFile.name} (${dicomFile.sizeOriginal} bytes)`);
    } catch (error) {
      console.log(`❌ DICOM file NOT FOUND`);
      return;
    }
    
    // Check if PNG file exists with expected ID
    console.log('\n🔍 Checking for PNG file...');
    try {
      const pngFile = await storage.getFile(bucketId, expectedPngFileId);
      console.log(`✅ PNG file exists with correct ID!`);
      console.log(`   File ID: ${pngFile.$id}`);
      console.log(`   Filename: ${pngFile.name}`);
      console.log(`   Size: ${pngFile.sizeOriginal} bytes`);
      console.log(`   MIME: ${pngFile.mimeType}`);
      console.log('\n✅ NAMING CONVENTION IS WORKING CORRECTLY!');
    } catch (error) {
      if (error.code === 404) {
        console.log(`❌ PNG file NOT FOUND at expected ID: ${expectedPngFileId}`);
        console.log('\nPossible reasons:');
        console.log('1. Conversion function has not run yet');
        console.log('2. Conversion function failed');
        console.log('3. Old function code is still deployed (uses random IDs)');
        console.log('\nNext steps:');
        console.log('1. Check Appwrite Functions execution logs');
        console.log('2. Redeploy conversion function with updated code');
        console.log('3. Re-trigger conversion for this DICOM file');
      } else {
        console.error(`❌ Error checking PNG file:`, error.message);
      }
    }
    
    // List all files to see what IDs exist
    console.log('\n📚 All files in bucket (first 25):');
    const files = await storage.listFiles(bucketId);
    files.files.forEach(file => {
      const isPng = file.mimeType === 'image/png';
      const isDicom = file.mimeType === 'application/dicom' || file.name.endsWith('.dcm');
      const icon = isPng ? '🖼️ ' : isDicom ? '🏥' : '📄';
      console.log(`   ${icon} ${file.$id} - ${file.name}`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
