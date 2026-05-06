#!/usr/bin/env node

/**
 * Debug script to test DICOM function invocation
 * This simulates what happens when you upload a DICOM file
 */

import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load both .env and .env.local
dotenv.config({ path: resolve(__dirname, '../.env') });
dotenv.config({ path: resolve(__dirname, '../.env.local'), override: true });

const ENDPOINT = (process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://syd.cloud.appwrite.io/v1').trim().replace(/\/v1\/?$/, '');
const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID?.trim();
const API_KEY = process.env.APPWRITE_API_KEY?.trim();
const FUNCTION_ID = (process.env.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID || 'dicom-to-png').trim();
const BUCKET_ID = process.env.NEXT_PUBLIC_APPWRITE_STORAGE_ID?.trim();

console.log('🔧 DICOM Function Test\n');
console.log('Configuration:');
console.log(`  Endpoint:     ${ENDPOINT}`);
console.log(`  Project ID:   ${PROJECT_ID}`);
console.log(`  Function ID:  ${FUNCTION_ID}`);
console.log(`  Bucket ID:    ${BUCKET_ID}`);
console.log(`  API Key:      ${API_KEY ? '✓ Set (' + API_KEY.substring(0, 20) + '...)' : '✗ Missing'}\n`);

if (!API_KEY) {
  console.error('❌ APPWRITE_API_KEY is not set in .env.local');
  console.error('   This is required to trigger the function!\n');
  process.exit(1);
}

if (!FUNCTION_ID) {
  console.error('❌ NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID is not set');
  process.exit(1);
}

// Test function invocation with a dummy payload
async function testFunctionCall() {
  const fnUrl = `${ENDPOINT}/v1/functions/${encodeURIComponent(FUNCTION_ID)}/executions`;
  
  console.log('📡 Testing function invocation...');
  console.log(`   URL: ${fnUrl}\n`);

  const testPayload = {
    fileId: 'test-file-id',
    bucketId: BUCKET_ID,
    endpoint: ENDPOINT,
    projectId: PROJECT_ID,
    studyId: null,
    webappUrl: 'http://localhost:3000'
  };

  console.log('📦 Test payload:');
  console.log(JSON.stringify(testPayload, null, 2));
  console.log('');

  try {
    const response = await fetch(fnUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Appwrite-Key': API_KEY,
        'X-Appwrite-Project': PROJECT_ID
      },
      body: JSON.stringify(testPayload)
    });

    console.log(`📊 Response status: ${response.status} ${response.statusText}`);

    if (!response.ok) {
      const text = await response.text();
      console.error('❌ Function invocation failed!');
      console.error('   Response:', text);
      console.error('\n💡 Possible issues:');
      console.error('   - Function ID is incorrect');
      console.error('   - API key lacks permissions');
      console.error('   - Function is not deployed');
      return false;
    }

    const result = await response.json();
    console.log('✅ Function invoked successfully!');
    console.log('\n📄 Execution details:');
    console.log(`   Execution ID: ${result.$id}`);
    console.log(`   Status: ${result.status}`);
    console.log(`   Created: ${new Date(result.$createdAt).toLocaleString()}`);
    
    if (result.status === 'failed') {
      console.warn('\n⚠️  Execution failed (this is expected with test data)');
      console.log('   The function was triggered but failed because test-file-id doesn\'t exist');
      console.log('   This is NORMAL - it proves the trigger mechanism works!');
    }

    console.log('\n✅ Function triggering mechanism is working correctly!');
    console.log('   When you upload a real DICOM file, it should trigger automatically.');
    
    return true;
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error('\n💡 Check:');
    console.error('   - Network connection');
    console.error('   - Appwrite endpoint is correct');
    console.error('   - API key is valid');
    return false;
  }
}

// Check recent executions
async function checkRecentExecutions() {
  const execUrl = `${ENDPOINT}/v1/functions/${encodeURIComponent(FUNCTION_ID)}/executions`;
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📋 Checking recent function executions...\n');

  try {
    const response = await fetch(execUrl, {
      headers: {
        'X-Appwrite-Key': API_KEY,
        'X-Appwrite-Project': PROJECT_ID
      }
    });

    if (!response.ok) {
      console.error('❌ Could not fetch executions');
      return;
    }

    const data = await response.json();
    
    if (data.total === 0) {
      console.log('⚠️  No executions found!');
      console.log('   This means the function has never been triggered.');
      console.log('   After uploading a DICOM file, you should see executions here.\n');
      return;
    }

    console.log(`Found ${data.total} execution(s)\n`);
    
    // Show last 5 executions
    const recentExecs = data.executions.slice(0, 5);
    recentExecs.forEach((exec, i) => {
      console.log(`${i + 1}. Execution ${exec.$id}`);
      console.log(`   Status: ${exec.status}`);
      console.log(`   Created: ${new Date(exec.$createdAt).toLocaleString()}`);
      console.log(`   Duration: ${exec.duration || 'N/A'}s`);
      if (exec.responseStatusCode) {
        console.log(`   Response Code: ${exec.responseStatusCode}`);
      }
      console.log('');
    });

    console.log('💡 To see detailed logs, visit:');
    console.log(`   https://syd.cloud.appwrite.io/console/project-${PROJECT_ID}/functions/${FUNCTION_ID}/executions`);
    
  } catch (error) {
    console.error('❌ Error fetching executions:', error.message);
  }
}

// Run tests
async function runTests() {
  await testFunctionCall();
  await checkRecentExecutions();
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('Next steps:');
  console.log('  1. Upload a DICOM file through your app');
  console.log('  2. Check the Next.js server console for "Convert function invoked"');
  console.log('  3. Check Appwrite Console for new executions');
  console.log('  4. Look for PNG file with ID: {dicom_file_id}_png');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

runTests();
