#!/usr/bin/env node

/**
 * Check if DICOM to PNG function exists and is configured correctly
 */

import 'dotenv/config';

const ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT?.replace(/\/v1\/?$/, '') || 'https://syd.cloud.appwrite.io';
const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const API_KEY = process.env.APPWRITE_API_KEY;
const FUNCTION_ID = process.env.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID || 'dicom-to-png';

console.log('🔍 Checking DICOM to PNG Function Configuration...\n');
console.log('Configuration:');
console.log(`  Endpoint: ${ENDPOINT}`);
console.log(`  Project ID: ${PROJECT_ID}`);
console.log(`  Function ID: ${FUNCTION_ID}`);
console.log(`  API Key: ${API_KEY ? '✓ Set' : '✗ Missing'}\n`);

if (!API_KEY) {
  console.error('❌ APPWRITE_API_KEY is not set in .env.local');
  process.exit(1);
}

// Check if function exists
const checkFunction = async () => {
  try {
    const url = `${ENDPOINT}/v1/functions/${FUNCTION_ID}`;
    const response = await fetch(url, {
      headers: {
        'X-Appwrite-Project': PROJECT_ID,
        'X-Appwrite-Key': API_KEY,
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        console.error(`❌ Function "${FUNCTION_ID}" does NOT exist in Appwrite!`);
        console.error('\n📝 To fix this:');
        console.error('1. Go to: https://syd.cloud.appwrite.io/console/project-project-jointwise/functions');
        console.error('2. Click "Create Function"');
        console.error(`3. Set Function ID to: ${FUNCTION_ID}`);
        console.error('4. Upload: appwrite-functions/convert_dicom_to_png/convert_dicom_to_png.tar.gz');
        console.error('5. Set Entrypoint to: main.py');
        console.error('6. Configure environment variables');
        return false;
      }
      throw new Error(`HTTP ${response.status}: ${await response.text()}`);
    }

    const data = await response.json();
    console.log('✅ Function exists!');
    console.log(`   Name: ${data.name}`);
    console.log(`   Status: ${data.status || 'active'}`);
    console.log(`   Runtime: ${data.runtime}`);
    console.log(`   Entrypoint: ${data.entrypoint}\n`);

    // Check deployments
    const deploymentsUrl = `${ENDPOINT}/v1/functions/${FUNCTION_ID}/deployments`;
    const deploymentsResponse = await fetch(deploymentsUrl, {
      headers: {
        'X-Appwrite-Project': PROJECT_ID,
        'X-Appwrite-Key': API_KEY,
      }
    });

    if (deploymentsResponse.ok) {
      const deployments = await deploymentsResponse.json();
      if (deployments.total > 0) {
        console.log(`✅ Found ${deployments.total} deployment(s)`);
        const active = deployments.deployments.find(d => d.status === 'ready');
        if (active) {
          console.log(`   Active deployment: ${active.$id}`);
          console.log(`   Created: ${new Date(active.$createdAt).toLocaleString()}\n`);
        } else {
          console.warn('⚠️  No active (ready) deployment found');
        }
      } else {
        console.error('❌ No deployments found!');
        console.error('   Upload convert_dicom_to_png.tar.gz to deploy the function\n');
      }
    }

    // Check variables
    const varsUrl = `${ENDPOINT}/v1/functions/${FUNCTION_ID}/variables`;
    const varsResponse = await fetch(varsUrl, {
      headers: {
        'X-Appwrite-Project': PROJECT_ID,
        'X-Appwrite-Key': API_KEY,
      }
    });

    if (varsResponse.ok) {
      const vars = await varsResponse.json();
      console.log(`Environment Variables: ${vars.total} configured`);
      
      const requiredVars = [
        'APPWRITE_ENDPOINT',
        'APPWRITE_PROJECT_ID',
        'APPWRITE_API_KEY',
        'APPWRITE_STORAGE_ID'
      ];

      const existingVars = vars.variables.map(v => v.key);
      requiredVars.forEach(varName => {
        if (existingVars.includes(varName)) {
          console.log(`   ✓ ${varName}`);
        } else {
          console.log(`   ✗ ${varName} (MISSING)`);
        }
      });
    }

    return true;
  } catch (error) {
    console.error('❌ Error checking function:', error.message);
    return false;
  }
};

checkFunction();
