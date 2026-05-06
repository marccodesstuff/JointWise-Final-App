#!/usr/bin/env node

/**
 * Debug script to manually add a PNG file ID to a study
 * This will help test if the update mechanism works
 * 
 * Usage: node scripts/add-png-to-study.mjs <studyId> <pngFileId>
 */

import { Client, Databases } from 'node-appwrite';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || 'jointwise_db';
const studiesCollectionId = process.env.NEXT_PUBLIC_APPWRITE_STUDIES_COLLECTION_ID || 'studies';

if (!projectId || !apiKey) {
  console.error('❌ Missing environment variables');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

const databases = new Databases(client);

const studyId = process.argv[2];
const pngFileId = process.argv[3];

if (!studyId) {
  console.error('Usage: node scripts/add-png-to-study.mjs <studyId> [pngFileId]');
  console.error('\nIf no pngFileId is provided, will just show current fileIds');
  process.exit(1);
}

async function main() {
  try {
    // Get current study
    console.log(`\n📋 Fetching study: ${studyId}\n`);
    const study = await databases.getDocument(databaseId, studiesCollectionId, studyId);
    
    console.log(`Study ID: ${study.studyId}`);
    console.log(`Patient ID: ${study.patientId}`);
    console.log(`Type: ${study.studyType}`);
    console.log(`Current fileIds: ${JSON.stringify(study.fileIds)}`);
    console.log(`Number of files: ${study.fileIds ? study.fileIds.length : 0}\n`);
    
    if (!pngFileId) {
      console.log('ℹ️  No PNG file ID provided. Just showing current state.');
      return;
    }
    
    // Add PNG file ID
    const existingFileIds = study.fileIds || [];
    
    if (existingFileIds.includes(pngFileId)) {
      console.log(`⚠️  File ID ${pngFileId} already exists in the array!`);
      return;
    }
    
    existingFileIds.push(pngFileId);
    
    console.log(`🔄 Updating study with new fileIds: ${JSON.stringify(existingFileIds)}\n`);
    
    const updated = await databases.updateDocument(
      databaseId,
      studiesCollectionId,
      studyId,
      { fileIds: existingFileIds }
    );
    
    console.log('✅ Study updated successfully!');
    console.log(`New fileIds: ${JSON.stringify(updated.fileIds)}`);
    console.log(`Number of files: ${updated.fileIds.length}`);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Response:', error.response);
    }
    process.exit(1);
  }
}

main();
