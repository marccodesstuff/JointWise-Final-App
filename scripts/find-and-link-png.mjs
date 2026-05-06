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

async function findAndLinkPng() {
  try {
    console.log('\n🔍 Finding PNG File');
    console.log('===================\n');
    
    // Try various possible PNG file IDs based on the screenshot
    const possiblePngIds = [
      '68f6b8147ecefe9ac869.png',
      '68f6b8147ecefe9ac869_converted',
      '68f6b8147ecefe9ac869-png',
    ];
    
    // Also check for the other DICOM file
    const otherDicomId = '68f6b750ca580edbd065';
    possiblePngIds.push(
      `${otherDicomId}.png`,
      `${otherDicomId}_converted`,
      `${otherDicomId}-png`
    );
    
    console.log('Trying possible PNG file IDs:');
    let foundPngFileId = null;
    let foundPngFile = null;
    
    for (const id of possiblePngIds) {
      console.log(`  - ${id}...`);
      try {
        const file = await storage.getFile(storageId, id);
        console.log(`    ✓ FOUND! Name: ${file.name}, Type: ${file.mimeType}`);
        foundPngFileId = id;
        foundPngFile = file;
        break;
      } catch (error) {
        console.log(`    ✗ Not found`);
      }
    }
    
    if (!foundPngFileId) {
      console.log('\n❌ Could not find PNG file with common ID patterns.');
      console.log('\n💡 The PNG file ID in the screenshot appears to be different.');
      console.log('   Can you provide the exact File ID from the Appwrite console?');
      console.log('   Click on the PNG file in the screenshot and copy its ID.');
      return;
    }
    
    console.log(`\n✓ Found PNG file: ${foundPngFileId}`);
    
    // Now find which study to link it to
    console.log('\n📚 Finding matching study...');
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    
    // Try to match based on the base DICOM file ID
    let matchingStudy = null;
    for (const study of studies.documents) {
      console.log(`\n  Checking study: ${study.studyId}`);
      console.log(`    File IDs: ${JSON.stringify(study.fileIds)}`);
      
      // Check if any DICOM file in this study matches
      for (const fileId of study.fileIds) {
        if (foundPngFileId.startsWith(fileId) || fileId.startsWith(foundPngFileId.split('.')[0].split('_')[0])) {
          matchingStudy = study;
          console.log(`    ✓ This looks like a match!`);
          break;
        }
      }
      if (matchingStudy) break;
    }
    
    if (!matchingStudy) {
      console.log('\n⚠️  Could not automatically match PNG to a study.');
      console.log('   Studies available:');
      studies.documents.forEach(s => {
        console.log(`      - ${s.studyId}: ${JSON.stringify(s.fileIds)}`);
      });
      return;
    }
    
    // Add PNG to study
    console.log(`\n🔧 Linking PNG to study: ${matchingStudy.studyId}`);
    
    if (matchingStudy.fileIds.includes(foundPngFileId)) {
      console.log('   ℹ️  PNG already linked!');
      return;
    }
    
    const updatedFileIds = [...matchingStudy.fileIds, foundPngFileId];
    
    const updated = await databases.updateDocument(
      databaseId,
      studiesCollectionId,
      matchingStudy.$id,
      { fileIds: updatedFileIds }
    );
    
    console.log('\n✅ SUCCESS!');
    console.log(`   Updated fileIds: ${JSON.stringify(updated.fileIds)}`);
    console.log('\n🎉 Refresh the Patient Images page!');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

findAndLinkPng();
