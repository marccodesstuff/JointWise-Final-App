#!/usr/bin/env node

import { Client, Databases, Storage } from 'node-appwrite';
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

const databases = new Databases(client);
const storage = new Storage(client);

const databaseId = envVars.NEXT_PUBLIC_APPWRITE_DATABASE_ID;
const studiesCollectionId = envVars.NEXT_PUBLIC_APPWRITE_STUDIES_COLLECTION_ID;
const storageId = envVars.NEXT_PUBLIC_APPWRITE_STORAGE_ID;

async function addPngToStudy() {
  try {
    console.log('\n🔗 Adding PNG File to Study');
    console.log('============================\n');
    
    // From the screenshot, the PNG file is named: 68f6b8147ecefe9ac869.png
    // We need to find what its actual file ID is in storage
    
    // Try to get file with various possible IDs
    const possiblePngIds = [
      '68f6b8147ecefe9ac869',  // Same as DICOM
      '68f6b750ca580edbd065',  // Other DICOM
    ];
    
    console.log('Step 1: Checking existing files to find which is PNG...\n');
    
    let pngFileId = null;
    let pngFile = null;
    let dicomFileId = null;
    
    for (const id of possiblePngIds) {
      try {
        const file = await storage.getFile(storageId, id);
        console.log(`File ID: ${id}`);
        console.log(`  Name: ${file.name}`);
        console.log(`  MIME: ${file.mimeType}`);
        console.log(`  Size: ${Math.round(file.sizeOriginal / 1024)} KB`);
        
        if (file.name.toLowerCase().endsWith('.png') || file.mimeType === 'image/png') {
          pngFileId = id;
          pngFile = file;
          console.log(`  ✓ THIS IS THE PNG FILE!\n`);
        } else {
          console.log(`  ℹ️  This is a DICOM file\n`);
          if (!dicomFileId) dicomFileId = id;
        }
      } catch (error) {
        console.log(`File ID: ${id} - Not found\n`);
      }
    }
    
    if (!pngFileId) {
      console.log('❌ No PNG file found!');
      console.log('\nThe PNG file visible in Appwrite Console is not accessible via the API.');
      console.log('This could mean:');
      console.log('1. The PNG file has a different file ID');
      console.log('2. There are permission issues');
      console.log('3. The PNG needs to be uploaded through the conversion function');
      console.log('\n💡 Please check the Appwrite Console and click on the PNG file to see its actual File ID.');
      return;
    }
    
    console.log(`\n✓ Found PNG file: ${pngFileId}`);
    console.log(`  Name: ${pngFile.name}`);
    
    // Step 2: Find the study to link it to
    console.log('\nStep 2: Finding the appropriate study...\n');
    
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    
    // Try to match based on DICOM file ID or study ID
    let targetStudy = null;
    
    // If PNG has similar ID to DICOM, match them
    for (const study of studies.documents) {
      console.log(`Study: ${study.studyId}`);
      console.log(`  Current fileIds: ${JSON.stringify(study.fileIds)}`);
      
      if (study.fileIds.includes(dicomFileId)) {
        targetStudy = study;
        console.log(`  ✓ This study matches!\n`);
        break;
      }
      console.log();
    }
    
    if (!targetStudy) {
      // Just use the first study
      targetStudy = studies.documents[0];
      console.log(`⚠️  No perfect match, using first study: ${targetStudy.studyId}\n`);
    }
    
    // Step 3: Add PNG to study if not already there
    console.log('Step 3: Adding PNG file ID to study...\n');
    
    if (targetStudy.fileIds.includes(pngFileId)) {
      console.log('ℹ️  PNG file is already linked to this study!');
      return;
    }
    
    const updatedFileIds = [...targetStudy.fileIds, pngFileId];
    console.log(`Adding PNG file ID: ${pngFileId}`);
    console.log(`New fileIds array: ${JSON.stringify(updatedFileIds)}`);
    
    const updated = await databases.updateDocument(
      databaseId,
      studiesCollectionId,
      targetStudy.$id,
      { fileIds: updatedFileIds }
    );
    
    console.log('\n✅ SUCCESS!');
    console.log(`Study ${updated.studyId} now has fileIds: ${JSON.stringify(updated.fileIds)}`);
    console.log('\n🎉 Refresh the Patient Images page to see the image!');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

addPngToStudy();
