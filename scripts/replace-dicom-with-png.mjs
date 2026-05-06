#!/usr/bin/env node

import { Client, Databases, Storage, Query } from 'node-appwrite';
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

async function findPngAndUpdateStudy() {
  try {
    console.log('\n🔍 Finding PNG Files and Updating Studies');
    console.log('==========================================\n');
    
    // Step 1: Get all studies
    console.log('Step 1: Getting all studies...\n');
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    
    console.log(`Found ${studies.documents.length} studies:\n`);
    studies.documents.forEach((study, idx) => {
      console.log(`Study ${idx + 1}: ${study.studyId}`);
      console.log(`  Document ID: ${study.$id}`);
      console.log(`  Current fileIds: ${JSON.stringify(study.fileIds)}`);
      console.log();
    });
    
    // Step 2: For each study, find the PNG file with matching filename
    console.log('\nStep 2: Finding PNG files for each study...\n');
    
    for (const study of studies.documents) {
      console.log(`\n🔍 Processing study: ${study.studyId}`);
      
      const currentFileIds = study.fileIds || [];
      if (currentFileIds.length === 0) {
        console.log('  ⚠️  Study has no file IDs');
        continue;
      }
      
      // The current fileId is the DICOM file ID
      const dicomFileId = currentFileIds[0];
      console.log(`  Current fileId (DICOM): ${dicomFileId}`);
      
      // Try to find PNG file with filename matching the DICOM ID
      const expectedPngFilename = `${dicomFileId}.png`;
      console.log(`  Looking for PNG with filename: ${expectedPngFilename}`);
      
      // Get all files and search for matching PNG
      let foundPngFileId = null;
      
      // Try using search query
      try {
        const searchResults = await storage.listFiles(
          storageId,
          [Query.search('name', expectedPngFilename)],
          100
        );
        
        if (searchResults.files.length > 0) {
          const pngFile = searchResults.files[0];
          foundPngFileId = pngFile.$id;
          console.log(`  ✅ FOUND PNG FILE!`);
          console.log(`     File ID: ${foundPngFileId}`);
          console.log(`     Filename: ${pngFile.name}`);
          console.log(`     MIME: ${pngFile.mimeType}`);
          
          // Update the study to use PNG file ID instead of DICOM file ID
          console.log(`\n  🔧 Updating study to use PNG file ID...`);
          
          const updated = await databases.updateDocument(
            databaseId,
            studiesCollectionId,
            study.$id,
            { fileIds: [foundPngFileId] }  // Replace DICOM ID with PNG ID
          );
          
          console.log(`  ✅ Updated! New fileIds: ${JSON.stringify(updated.fileIds)}`);
        } else {
          console.log(`  ❌ PNG file not found`);
          console.log(`     The conversion function may not have run yet for this DICOM file`);
        }
      } catch (error) {
        console.log(`  ❌ Error searching for PNG: ${error.message}`);
      }
    }
    
    console.log('\n\n✅ Done! Refresh the Patient Images page to see results.');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

findPngAndUpdateStudy();
