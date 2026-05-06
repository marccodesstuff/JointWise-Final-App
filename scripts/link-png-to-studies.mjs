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

async function linkPngToStudies() {
  try {
    console.log('\n🔗 Linking PNG Files to Studies');
    console.log('================================\n');
    
    // 1. Get all files in storage
    console.log('📦 Step 1: Fetching all storage files...');
    const allFiles = await storage.listFiles(storageId, [], 100);
    console.log(`   Found ${allFiles.files.length} total files`);
    
    // 2. Identify PNG files
    const pngFiles = allFiles.files.filter(f => 
      f.name.toLowerCase().endsWith('.png') && f.$id.includes('68f6b8147ecefe9ac869')
    );
    
    console.log(`   Found ${pngFiles.length} PNG file(s) to link`);
    
    if (pngFiles.length === 0) {
      console.log('\n❌ No PNG files found to link!');
      return;
    }
    
    pngFiles.forEach(file => {
      console.log(`\n   🖼️  PNG: ${file.name}`);
      console.log(`      File ID: ${file.$id}`);
      console.log(`      Size: ${Math.round(file.sizeOriginal / 1024)} KB`);
    });
    
    // 3. Get all studies
    console.log('\n\n📚 Step 2: Fetching studies...');
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    console.log(`   Found ${studies.documents.length} study/studies`);
    
    // 4. Try to match PNG files to studies based on original DICOM file ID
    console.log('\n\n🔍 Step 3: Matching and linking PNG files to studies...');
    
    let updateCount = 0;
    
    for (const pngFile of pngFiles) {
      // The PNG file ID should match or be related to a DICOM file
      // Looking at the file: 68f6b8147ecefe9ac869.png
      // It might be related to DICOM file: 68f6b8147ecefe9ac869
      
      const possibleDicomId = pngFile.$id.replace('.png', '');
      console.log(`\n   Processing PNG: ${pngFile.name}`);
      console.log(`   Looking for DICOM file: ${possibleDicomId}`);
      
      // Find study with this DICOM file
      const matchingStudy = studies.documents.find(study => 
        study.fileIds && study.fileIds.includes(possibleDicomId)
      );
      
      if (matchingStudy) {
        console.log(`   ✓ Found matching study: ${matchingStudy.studyId}`);
        console.log(`     Current fileIds: ${matchingStudy.fileIds}`);
        
        // Check if PNG is already linked
        if (matchingStudy.fileIds.includes(pngFile.$id)) {
          console.log(`     ℹ️  PNG already linked to this study`);
        } else {
          console.log(`     Adding PNG file ID: ${pngFile.$id}`);
          
          // Add PNG to fileIds array
          const updatedFileIds = [...matchingStudy.fileIds, pngFile.$id];
          
          try {
            await databases.updateDocument(
              databaseId,
              studiesCollectionId,
              matchingStudy.$id,
              { fileIds: updatedFileIds }
            );
            
            console.log(`     ✅ Successfully linked PNG to study!`);
            console.log(`     New fileIds: ${updatedFileIds}`);
            updateCount++;
          } catch (error) {
            console.error(`     ❌ Failed to update study: ${error.message}`);
          }
        }
      } else {
        console.log(`   ⚠️  No matching study found for this PNG`);
        console.log(`      You may need to manually link it`);
      }
    }
    
    console.log('\n\n📝 SUMMARY');
    console.log('=========');
    console.log(`PNG files found: ${pngFiles.length}`);
    console.log(`Studies updated: ${updateCount}`);
    
    if (updateCount > 0) {
      console.log('\n✅ Success! Refresh the Patient Images page to see the images.');
    } else {
      console.log('\n⚠️  No studies were updated. The PNG files may already be linked or need manual intervention.');
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

linkPngToStudies();
