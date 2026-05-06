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

async function debugPatientImages() {
  try {
    const patientId = '68f5dd6760372220ee80';
    
    console.log('\n🔍 Debugging Patient Images Issue');
    console.log('=================================\n');
    console.log('Patient ID:', patientId);
    console.log('Database ID:', databaseId);
    console.log('Studies Collection ID:', studiesCollectionId);
    console.log('Storage ID:', storageId);
    
    // 1. Get studies for this patient
    console.log('\n\n📋 Step 1: Fetching studies for patient...');
    const studies = await databases.listDocuments(
      databaseId,
      studiesCollectionId,
      [Query.equal('patientId', patientId)]
    );
    
    console.log(`\n✓ Found ${studies.documents.length} study/studies`);
    
    if (studies.documents.length === 0) {
      console.log('\n❌ No studies found for this patient!');
      return;
    }
    
    studies.documents.forEach((study, idx) => {
      console.log(`\n📊 Study ${idx + 1}:`);
      console.log('   Study ID:', study.studyId);
      console.log('   Study Type:', study.studyType);
      console.log('   Description:', study.description || 'N/A');
      console.log('   File IDs:', study.fileIds);
      console.log('   Number of files:', study.fileIds?.length || 0);
      
      if (!study.fileIds || study.fileIds.length === 0) {
        console.log('   ⚠️  WARNING: No files linked to this study!');
      }
    });
    
    // 2. Check storage files
    console.log('\n\n📦 Step 2: Checking storage files...');
    const files = await storage.listFiles(storageId, [], 100);
    
    console.log(`\n✓ Total files in storage: ${files.files.length}`);
    
    // Categorize files
    const dicomFiles = files.files.filter(f => 
      f.name.toLowerCase().endsWith('.dcm') || 
      f.mimeType === 'application/dicom'
    );
    const pngFiles = files.files.filter(f => 
      f.name.toLowerCase().endsWith('.png')
    );
    const otherFiles = files.files.filter(f => 
      !f.name.toLowerCase().endsWith('.dcm') && 
      !f.name.toLowerCase().endsWith('.png') &&
      f.mimeType !== 'application/dicom'
    );
    
    console.log(`   - DICOM files: ${dicomFiles.length}`);
    console.log(`   - PNG files: ${pngFiles.length}`);
    console.log(`   - Other files: ${otherFiles.length}`);
    
    // Show PNG files details
    if (pngFiles.length > 0) {
      console.log('\n🖼️  PNG Files in Storage:');
      pngFiles.forEach((file, idx) => {
        console.log(`\n   PNG ${idx + 1}:`);
        console.log('      Name:', file.name);
        console.log('      File ID:', file.$id);
        console.log('      Size:', Math.round(file.sizeOriginal / 1024), 'KB');
        console.log('      Created:', new Date(file.$createdAt).toLocaleString());
      });
    } else {
      console.log('\n❌ No PNG files found in storage!');
      console.log('   This means DICOM conversion is not working or not producing PNG files.');
    }
    
    // 3. Check for orphaned files
    console.log('\n\n🔗 Step 3: Checking file linkage...');
    const allStudyFileIds = studies.documents.flatMap(s => s.fileIds || []);
    console.log('File IDs in studies:', allStudyFileIds);
    
    const orphanedFiles = files.files.filter(f => !allStudyFileIds.includes(f.$id));
    
    if (orphanedFiles.length > 0) {
      console.log(`\n⚠️  Found ${orphanedFiles.length} orphaned file(s) (in storage but not linked to any study):`);
      orphanedFiles.forEach((file, idx) => {
        console.log(`\n   Orphaned File ${idx + 1}:`);
        console.log('      Name:', file.name);
        console.log('      File ID:', file.$id);
        console.log('      Type:', file.mimeType);
        console.log('      Size:', Math.round(file.sizeOriginal / 1024), 'KB');
      });
      
      // Check if orphaned PNGs exist
      const orphanedPngs = orphanedFiles.filter(f => f.name.toLowerCase().endsWith('.png'));
      if (orphanedPngs.length > 0) {
        console.log(`\n\n💡 SOLUTION NEEDED: ${orphanedPngs.length} PNG file(s) exist but are not linked to studies!`);
        console.log('   These files need to be added to the study.fileIds array.');
        console.log('\n   You can fix this by running:');
        console.log('   node scripts/add-png-to-study.mjs');
      }
    } else {
      console.log('\n✓ All storage files are properly linked to studies');
    }
    
    // 4. Test preview URL generation
    console.log('\n\n🌐 Step 4: Testing preview URL generation...');
    if (allStudyFileIds.length > 0) {
      const testFileId = allStudyFileIds[0];
      console.log('Testing with file ID:', testFileId);
      
      const previewUrl = `${envVars.NEXT_PUBLIC_APPWRITE_ENDPOINT.replace(/\/v1\/?$/, '')}/v1/storage/buckets/${storageId}/files/${testFileId}/preview?width=300&height=200&quality=80&output=jpg`;
      console.log('\nGenerated preview URL:');
      console.log(previewUrl);
      console.log('\n💡 Open this URL in a browser to test if the image loads.');
      console.log('   If it fails, check bucket permissions in Appwrite Console.');
    }
    
    // 5. Summary
    console.log('\n\n📝 SUMMARY');
    console.log('=========');
    console.log('Studies for patient:', studies.documents.length);
    console.log('Total storage files:', files.files.length);
    console.log('PNG files:', pngFiles.length);
    console.log('Orphaned files:', orphanedFiles.length);
    
    if (pngFiles.length === 0) {
      console.log('\n❌ ISSUE: No PNG files found - DICOM conversion is not working!');
      console.log('   Check the convert_dicom_to_png function deployment and triggers.');
    } else if (orphanedFiles.filter(f => f.name.toLowerCase().endsWith('.png')).length > 0) {
      console.log('\n❌ ISSUE: PNG files exist but are not linked to studies!');
      console.log('   Run: node scripts/add-png-to-study.mjs');
    } else {
      console.log('\n✅ All looks good! PNG files are properly linked.');
      console.log('   If images still don\'t show, check:');
      console.log('   1. Bucket permissions in Appwrite Console');
      console.log('   2. Browser console for errors');
      console.log('   3. Network tab to see if preview requests are successful');
    }
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

debugPatientImages();
