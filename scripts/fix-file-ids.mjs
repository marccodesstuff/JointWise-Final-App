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

async function replaceDicomWithPng() {
  try {
    console.log('\n🔄 Replacing DICOM File IDs with PNG File IDs');
    console.log('=============================================\n');
    
    // Get all studies
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    
    console.log(`Found ${studies.documents.length} studies\n`);
    
    for (const study of studies.documents) {
      console.log(`\n📊 Study: ${study.studyId}`);
      console.log(`   Current fileIds: ${JSON.stringify(study.fileIds)}`);
      
      if (!study.fileIds || study.fileIds.length === 0) {
        console.log('   ⚠️  No file IDs in this study');
        continue;
      }
      
      const dicomFileId = study.fileIds[0];
      const pngFileId = `${dicomFileId}_png`;
      
      console.log(`   DICOM file ID: ${dicomFileId}`);
      console.log(`   Expected PNG file ID: ${pngFileId}`);
      
      // Verify PNG file exists
      try {
        const pngFile = await storage.getFile(storageId, pngFileId);
        console.log(`   ✅ PNG file exists!`);
        console.log(`      Filename: ${pngFile.name}`);
        console.log(`      MIME: ${pngFile.mimeType}`);
        console.log(`      Size: ${Math.round(pngFile.sizeOriginal / 1024)} KB`);
        
        // Update study to use PNG file ID
        console.log(`\n   🔧 Updating study to use PNG file ID...`);
        
        const updated = await databases.updateDocument(
          databaseId,
          studiesCollectionId,
          study.$id,
          { fileIds: [pngFileId] }  // Replace DICOM ID with PNG ID
        );
        
        console.log(`   ✅ SUCCESS! Updated fileIds: ${JSON.stringify(updated.fileIds)}`);
        
      } catch (error) {
        console.log(`   ❌ PNG file not found: ${error.message}`);
        console.log(`      The conversion function may not have run for this DICOM file yet`);
      }
    }
    
    console.log('\n\n✅ All done! Refresh the Patient Images page to see your images! 🎉');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

replaceDicomWithPng();
