#!/usr/bin/env node

/**
 * Appwrite Collection Setup Script
 * 
 * This script creates and configures all required collections for JointWise
 * with proper attributes including the fileIds array for studies.
 * 
 * Usage: node scripts/setup-appwrite-collections.mjs
 */

import { Client, Databases, ID, Permission, Role } from 'node-appwrite';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || 'jointwise_db';

if (!projectId || !apiKey) {
  console.error('❌ Missing required environment variables:');
  console.error('   NEXT_PUBLIC_APPWRITE_PROJECT_ID:', projectId ? '✓' : '✗');
  console.error('   APPWRITE_API_KEY:', apiKey ? '✓' : '✗');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

const databases = new Databases(client);

// Collection IDs
const COLLECTIONS = {
  patients: process.env.NEXT_PUBLIC_APPWRITE_PATIENTS_COLLECTION_ID || 'patients',
  studies: process.env.NEXT_PUBLIC_APPWRITE_STUDIES_COLLECTION_ID || 'studies',
  reports: process.env.NEXT_PUBLIC_APPWRITE_REPORTS_COLLECTION_ID || 'reports',
  metadata: process.env.NEXT_PUBLIC_APPWRITE_METADATA_COLLECTION_ID || 'metadata',
};

async function createDatabase() {
  try {
    console.log(`\n📦 Creating database: ${databaseId}`);
    await databases.create(databaseId, 'JointWise Database');
    console.log('✅ Database created successfully');
  } catch (error) {
    if (error.code === 409) {
      console.log('ℹ️  Database already exists');
    } else {
      console.error('❌ Error creating database:', error.message);
      throw error;
    }
  }
}

async function createPatientsCollection() {
  try {
    console.log(`\n👥 Creating Patients collection: ${COLLECTIONS.patients}`);
    
    await databases.createCollection(
      databaseId,
      COLLECTIONS.patients,
      'Patients',
      [
        Permission.read(Role.any()),
        Permission.create(Role.users()),
        Permission.update(Role.users()),
        Permission.delete(Role.users()),
      ]
    );
    
    // Create attributes
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'patientId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'name', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'gender', 50, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'dateOfBirth', 50, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'phone', 50, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'email', 255, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'medicalHistory', 10000, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'allergies', 1000, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.patients, 'currentMedications', 1000, false);
    
    console.log('✅ Patients collection created');
  } catch (error) {
    if (error.code === 409) {
      console.log('ℹ️  Patients collection already exists');
    } else {
      console.error('❌ Error creating patients collection:', error.message);
    }
  }
}

async function createStudiesCollection() {
  try {
    console.log(`\n🏥 Creating Studies collection: ${COLLECTIONS.studies}`);
    
    await databases.createCollection(
      databaseId,
      COLLECTIONS.studies,
      'Studies',
      [
        Permission.read(Role.any()),
        Permission.create(Role.users()),
        Permission.update(Role.users()),
        Permission.delete(Role.users()),
      ]
    );
    
    // Create attributes
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'studyId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'patientId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'studyType', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'studyDate', 50, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'description', 1000, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'bodyPart', 255, true);
    
    // 🔥 THIS IS THE CRITICAL ATTRIBUTE - Array of file IDs
    console.log('   Creating fileIds array attribute...');
    await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'fileIds', 255, false, undefined, true);
    
    await databases.createEnumAttribute(
      databaseId,
      COLLECTIONS.studies,
      'status',
      ['pending', 'in-progress', 'completed', 'reported'],
      false,
      'pending'
    );
    
    console.log('✅ Studies collection created with fileIds array');
  } catch (error) {
    if (error.code === 409) {
      console.log('ℹ️  Studies collection already exists');
      await checkStudiesAttributes();
    } else {
      console.error('❌ Error creating studies collection:', error.message);
    }
  }
}

async function checkStudiesAttributes() {
  try {
    console.log('   Checking studies collection attributes...');
    const collection = await databases.getCollection(databaseId, COLLECTIONS.studies);
    
    const hasFileIds = collection.attributes.some(attr => attr.key === 'fileIds');
    
    if (hasFileIds) {
      const fileIdsAttr = collection.attributes.find(attr => attr.key === 'fileIds');
      console.log(`   ✅ fileIds attribute exists (array: ${fileIdsAttr.array})`);
    } else {
      console.log('   ⚠️  fileIds attribute is MISSING! Creating it now...');
      await databases.createStringAttribute(databaseId, COLLECTIONS.studies, 'fileIds', 255, false, undefined, true);
      console.log('   ✅ fileIds attribute created');
    }
  } catch (error) {
    console.error('   ❌ Error checking attributes:', error.message);
  }
}

async function createReportsCollection() {
  try {
    console.log(`\n📋 Creating Reports collection: ${COLLECTIONS.reports}`);
    
    await databases.createCollection(
      databaseId,
      COLLECTIONS.reports,
      'Reports',
      [
        Permission.read(Role.any()),
        Permission.create(Role.users()),
        Permission.update(Role.users()),
        Permission.delete(Role.users()),
      ]
    );
    
    // Create attributes
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'reportId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'studyId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'patientId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'findings', 10000, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'impression', 10000, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'recommendations', 5000, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'radiologistId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'reportDate', 50, true);
    await databases.createEnumAttribute(
      databaseId,
      COLLECTIONS.reports,
      'status',
      ['draft', 'preliminary', 'final', 'amended'],
      true,
      'draft'
    );
    await databases.createEnumAttribute(
      databaseId,
      COLLECTIONS.reports,
      'urgencyLevel',
      ['routine', 'urgent', 'stat'],
      true,
      'routine'
    );
    await databases.createBooleanAttribute(databaseId, COLLECTIONS.reports, 'followUpRequired', true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'followUpDate', 50, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'templateUsed', 255, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.reports, 'createdBy', 255, true);
    
    console.log('✅ Reports collection created');
  } catch (error) {
    if (error.code === 409) {
      console.log('ℹ️  Reports collection already exists');
    } else {
      console.error('❌ Error creating reports collection:', error.message);
    }
  }
}

async function createMetadataCollection() {
  try {
    console.log(`\n🔬 Creating Metadata collection: ${COLLECTIONS.metadata}`);
    
    await databases.createCollection(
      databaseId,
      COLLECTIONS.metadata,
      'Study Metadata',
      [
        Permission.read(Role.any()),
        Permission.create(Role.users()),
        Permission.update(Role.users()),
        Permission.delete(Role.users()),
      ]
    );
    
    // Create attributes
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'studyId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'patientName', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'patientId', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'studyDate', 50, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'studyTime', 50, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'modality', 50, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'studyDescription', 1000, true);
    await databases.createIntegerAttribute(databaseId, COLLECTIONS.metadata, 'seriesCount', true);
    await databases.createIntegerAttribute(databaseId, COLLECTIONS.metadata, 'imageCount', true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'studyInstanceUID', 255, true);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'accessionNumber', 255, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'referringPhysician', 255, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'performingPhysician', 255, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'institutionName', 255, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'manufacturerModel', 255, false);
    await databases.createFloatAttribute(databaseId, COLLECTIONS.metadata, 'sliceThickness', false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'pixelSpacing', 100, false);
    await databases.createStringAttribute(databaseId, COLLECTIONS.metadata, 'imageOrientation', 100, false);
    await databases.createFloatAttribute(databaseId, COLLECTIONS.metadata, 'windowCenter', false);
    await databases.createFloatAttribute(databaseId, COLLECTIONS.metadata, 'windowWidth', false);
    await databases.createFloatAttribute(databaseId, COLLECTIONS.metadata, 'rescaleIntercept', false);
    await databases.createFloatAttribute(databaseId, COLLECTIONS.metadata, 'rescaleSlope', false);
    
    console.log('✅ Metadata collection created');
  } catch (error) {
    if (error.code === 409) {
      console.log('ℹ️  Metadata collection already exists');
    } else {
      console.error('❌ Error creating metadata collection:', error.message);
    }
  }
}

async function verifySetup() {
  console.log('\n🔍 Verifying Appwrite setup...\n');
  
  try {
    // Check database
    const db = await databases.get(databaseId);
    console.log(`✅ Database "${db.name}" exists (ID: ${db.$id})`);
    
    // Check collections
    for (const [name, id] of Object.entries(COLLECTIONS)) {
      try {
        const collection = await databases.getCollection(databaseId, id);
        console.log(`✅ Collection "${collection.name}" exists (ID: ${collection.$id})`);
        
        // Special check for studies collection fileIds attribute
        if (name === 'studies') {
          const fileIdsAttr = collection.attributes.find(attr => attr.key === 'fileIds');
          if (fileIdsAttr) {
            console.log(`   ✅ fileIds attribute: type=${fileIdsAttr.type}, array=${fileIdsAttr.array}, size=${fileIdsAttr.size}`);
          } else {
            console.log('   ❌ MISSING fileIds attribute!');
          }
        }
      } catch (error) {
        console.log(`❌ Collection "${name}" (${id}) NOT FOUND`);
      }
    }
  } catch (error) {
    console.error('❌ Verification error:', error.message);
  }
}

async function main() {
  console.log('🚀 JointWise Appwrite Setup Script\n');
  console.log(`📍 Endpoint: ${endpoint}`);
  console.log(`📦 Database: ${databaseId}`);
  console.log(`🔑 Project: ${projectId}\n`);
  
  try {
    await createDatabase();
    
    // Wait a bit for database to be ready
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await createPatientsCollection();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await createStudiesCollection();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await createReportsCollection();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await createMetadataCollection();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await verifySetup();
    
    console.log('\n✅ Setup complete!\n');
    console.log('Next steps:');
    console.log('1. Verify your .env.local has all the correct collection IDs');
    console.log('2. Set up storage bucket for medical images');
    console.log('3. Test by creating a patient and uploading a study\n');
    
  } catch (error) {
    console.error('\n❌ Setup failed:', error);
    process.exit(1);
  }
}

main();
