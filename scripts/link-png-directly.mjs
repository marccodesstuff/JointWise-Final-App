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

async function linkPngDirectly() {
  try {
    console.log('\n🔗 Linking PNG File to Study');
    console.log('============================\n');
    
    // Based on the screenshot, the PNG file is: 68f6b8147ecefe9ac869.png
    const pngFileId = '68f6b8147ecefe9ac869';
    const dicomFileId = '68f6b8147ecefe9ac869'; // Same base ID
    
    console.log('PNG File ID:', pngFileId);
    console.log('DICOM File ID:', dicomFileId);
    
    // 1. Verify PNG file exists
    console.log('\n📄 Step 1: Verifying PNG file exists...');
    try {
      const pngFile = await storage.getFile(storageId, pngFileId);
      console.log(`   ✓ PNG file found: ${pngFile.name}`);
      console.log(`     Size: ${Math.round(pngFile.sizeOriginal / 1024)} KB`);
    } catch (error) {
      console.error(`   ❌ PNG file not found: ${error.message}`);
      return;
    }
    
    // 2. Find study with the DICOM file
    console.log('\n📚 Step 2: Finding study with DICOM file...');
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    
    const matchingStudy = studies.documents.find(study => 
      study.fileIds && study.fileIds.includes(dicomFileId)
    );
    
    if (!matchingStudy) {
      console.error(`   ❌ No study found with DICOM file ID: ${dicomFileId}`);
      console.log('\n   Available studies:');
      studies.documents.forEach(s => {
        console.log(`      - ${s.studyId}: fileIds = ${s.fileIds}`);
      });
      return;
    }
    
    console.log(`   ✓ Found study: ${matchingStudy.studyId}`);
    console.log(`     Study ID: ${matchingStudy.$id}`);
    console.log(`     Current fileIds: ${JSON.stringify(matchingStudy.fileIds)}`);
    
    // 3. Check if PNG is already linked
    if (matchingStudy.fileIds.includes(pngFileId)) {
      console.log('\n   ℹ️  PNG file is already linked to this study!');
      console.log('     The images should be visible on the page.');
      return;
    }
    
    // 4. Add PNG to study
    console.log('\n🔧 Step 3: Adding PNG file to study...');
    const updatedFileIds = [...matchingStudy.fileIds, pngFileId];
    console.log(`   New fileIds will be: ${JSON.stringify(updatedFileIds)}`);
    
    try {
      const updated = await databases.updateDocument(
        databaseId,
        studiesCollectionId,
        matchingStudy.$id,
        { fileIds: updatedFileIds }
      );
      
      console.log('\n✅ SUCCESS! PNG file linked to study.');
      console.log(`   Study: ${updated.studyId}`);
      console.log(`   Updated fileIds: ${JSON.stringify(updated.fileIds)}`);
      console.log('\n🎉 Refresh the Patient Images page to see the image!');
      
    } catch (error) {
      console.error(`\n❌ Failed to update study: ${error.message}`);
      console.error(error);
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

linkPngDirectly();
