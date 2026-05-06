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
const patientsCollectionId = envVars.NEXT_PUBLIC_APPWRITE_PATIENTS_COLLECTION_ID;
const storageId = envVars.NEXT_PUBLIC_APPWRITE_STORAGE_ID;

async function listAllData() {
  try {
    console.log('\n🔍 Listing All Data in Database');
    console.log('================================\n');
    
    // 1. List all patients
    console.log('📋 PATIENTS:');
    const patients = await databases.listDocuments(databaseId, patientsCollectionId);
    console.log(`Found ${patients.documents.length} patient(s)\n`);
    
    patients.documents.forEach((patient, idx) => {
      console.log(`Patient ${idx + 1}:`);
      console.log('  ID:', patient.$id);
      console.log('  Name:', patient.name || 'N/A');
      console.log('  MRN:', patient.mrn || 'N/A');
      console.log('');
    });
    
    // 2. List all studies
    console.log('\n📚 STUDIES:');
    const studies = await databases.listDocuments(databaseId, studiesCollectionId, [], 100);
    console.log(`Found ${studies.documents.length} study/studies\n`);
    
    studies.documents.forEach((study, idx) => {
      console.log(`Study ${idx + 1}:`);
      console.log('  ID:', study.$id);
      console.log('  Study ID:', study.studyId);
      console.log('  Patient ID:', study.patientId);
      console.log('  Study Type:', study.studyType);
      console.log('  File IDs:', study.fileIds);
      console.log('  Files count:', study.fileIds?.length || 0);
      console.log('');
    });
    
    // 3. List storage files
    console.log('\n📦 STORAGE FILES:');
    const files = await storage.listFiles(storageId, [], 100);
    console.log(`Found ${files.files.length} file(s)\n`);
    
    files.files.forEach((file, idx) => {
      console.log(`File ${idx + 1}:`);
      console.log('  ID:', file.$id);
      console.log('  Name:', file.name);
      console.log('  Type:', file.mimeType);
      console.log('  Size:', Math.round(file.sizeOriginal / 1024), 'KB');
      console.log('');
    });
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

listAllData();
