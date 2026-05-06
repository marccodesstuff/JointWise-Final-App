#!/usr/bin/env node

import { Client, Functions } from 'node-appwrite';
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

const functions = new Functions(client);

async function triggerDicomConversion() {
  try {
    console.log('\n🔄 Triggering DICOM to PNG Conversion');
    console.log('====================================\n');
    
    const functionId = envVars.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID;
    
    if (!functionId) {
      console.error('❌ DICOM function ID not configured in .env');
      console.log('   Please set NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID');
      return;
    }
    
    console.log('Function ID:', functionId);
    
    // Get the study with DICOM files
    const fileIds = ['68f6b750ca580edbd065', '68f6b8147ecefe9ac869'];
    const studyIds = ['STD-1760999249179', 'STD-1760999444860'];
    
    console.log('\nTriggering conversions for files:');
    
    for (let i = 0; i < fileIds.length; i++) {
      const fileId = fileIds[i];
      const studyId = studyIds[i];
      
      console.log(`\n📄 File ${i + 1}: ${fileId}`);
      console.log(`   Study: ${studyId}`);
      
      try {
        // Create execution payload
        const payload = JSON.stringify({
          fileId: fileId,
          studyId: studyId,
          bucketId: envVars.NEXT_PUBLIC_APPWRITE_STORAGE_ID
        });
        
        console.log('   Payload:', payload);
        console.log('   Executing function...');
        
        const execution = await functions.createExecution(
          functionId,
          payload,
          false, // async
          '/',
          'POST',
          {}
        );
        
        console.log('   ✓ Execution created!');
        console.log('     Execution ID:', execution.$id);
        console.log('     Status:', execution.status);
        
        if (execution.responseBody) {
          console.log('     Response:', execution.responseBody);
        }
        
        // Wait a bit between executions
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error('   ❌ Failed to trigger conversion:', error.message);
        
        if (error.code === 404) {
          console.log('\n   💡 The function might not be deployed yet.');
          console.log('      Please deploy the convert_dicom_to_png function first:');
          console.log('      cd appwrite-functions/convert_dicom_to_png');
          console.log('      appwrite functions createDeployment');
        }
      }
    }
    
    console.log('\n✅ Done! Check the function executions in Appwrite Console.');
    console.log('   The PNG files should appear in storage once conversion completes.');
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    console.error(error);
  }
}

triggerDicomConversion();
