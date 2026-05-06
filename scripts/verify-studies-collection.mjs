#!/usr/bin/env node

/**
 * Quick verification script to check if fileIds attribute exists
 * in the studies collection
 * 
 * Usage: node scripts/verify-studies-collection.mjs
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
  console.error('❌ Missing environment variables. Check your .env.local file.');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

const databases = new Databases(client);

async function verifyStudiesCollection() {
  console.log('🔍 Checking Studies Collection...\n');
  console.log(`Database ID: ${databaseId}`);
  console.log(`Collection ID: ${studiesCollectionId}\n`);
  
  try {
    const collection = await databases.getCollection(databaseId, studiesCollectionId);
    
    console.log(`✅ Collection found: ${collection.name}`);
    console.log(`   Total attributes: ${collection.attributes.length}\n`);
    
    console.log('📋 Attributes:');
    collection.attributes.forEach(attr => {
      const arrayIndicator = attr.array ? ' [ARRAY]' : '';
      const requiredIndicator = attr.required ? ' (required)' : ' (optional)';
      console.log(`   • ${attr.key}: ${attr.type}${arrayIndicator}${requiredIndicator}`);
    });
    
    // Check specifically for fileIds
    const fileIdsAttr = collection.attributes.find(attr => attr.key === 'fileIds');
    
    console.log('\n🎯 Critical Check:');
    if (fileIdsAttr) {
      console.log('   ✅ fileIds attribute EXISTS');
      console.log(`      Type: ${fileIdsAttr.type}`);
      console.log(`      Array: ${fileIdsAttr.array}`);
      console.log(`      Required: ${fileIdsAttr.required}`);
      console.log(`      Size: ${fileIdsAttr.size}`);
      
      if (fileIdsAttr.array) {
        console.log('\n   ✅ PERFECT! The fileIds is configured as an array.');
        console.log('   This will allow storing multiple file IDs (DICOM + PNG).');
      } else {
        console.log('\n   ⚠️  WARNING: fileIds is NOT an array!');
        console.log('   You need to delete and recreate this attribute as an array.');
      }
    } else {
      console.log('   ❌ fileIds attribute DOES NOT EXIST!');
      console.log('   This is why PNG files are not appearing.');
      console.log('\n   To fix: Run the setup script:');
      console.log('   node scripts/setup-appwrite-collections.mjs');
    }
    
    // List some sample studies
    console.log('\n📚 Sample studies:');
    const studies = await databases.listDocuments(databaseId, studiesCollectionId);
    
    if (studies.documents.length === 0) {
      console.log('   No studies found.');
    } else {
      studies.documents.slice(0, 3).forEach(study => {
        console.log(`\n   Study: ${study.studyId || study.$id}`);
        console.log(`   Patient ID: ${study.patientId}`);
        console.log(`   Type: ${study.studyType}`);
        console.log(`   File IDs: ${study.fileIds ? JSON.stringify(study.fileIds) : 'null/undefined'}`);
        console.log(`   Number of files: ${study.fileIds ? study.fileIds.length : 0}`);
      });
    }
    
  } catch (error) {
    if (error.code === 404) {
      console.error('❌ Studies collection NOT FOUND!');
      console.error('   Run: node scripts/setup-appwrite-collections.mjs');
    } else {
      console.error('❌ Error:', error.message);
    }
    process.exit(1);
  }
}

verifyStudiesCollection();
