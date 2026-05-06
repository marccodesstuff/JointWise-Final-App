#!/usr/bin/env node

/**
 * Check the last failed execution to see detailed error logs
 */

import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });
dotenv.config({ path: resolve(__dirname, '../.env.local'), override: true });

const ENDPOINT = (process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://syd.cloud.appwrite.io/v1').trim().replace(/\/v1\/?$/, '');
const PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID?.trim();
const API_KEY = process.env.APPWRITE_API_KEY?.trim();
const FUNCTION_ID = (process.env.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID || 'dicom-to-png').trim();

console.log('📊 Checking last failed execution...\n');

async function getLastExecution() {
  try {
    const execUrl = `${ENDPOINT}/v1/functions/${FUNCTION_ID}/executions`;
    const response = await fetch(execUrl, {
      headers: {
        'X-Appwrite-Key': API_KEY,
        'X-Appwrite-Project': PROJECT_ID
      }
    });

    if (!response.ok) {
      console.error('❌ Failed to fetch executions');
      return;
    }

    const data = await response.json();
    
    if (data.total === 0) {
      console.log('No executions found');
      return;
    }

    // Get the most recent execution
    const lastExec = data.executions[0];
    
    console.log('🔍 Last Execution Details:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(`Execution ID: ${lastExec.$id}`);
    console.log(`Status: ${lastExec.status}`);
    console.log(`Status Code: ${lastExec.responseStatusCode}`);
    console.log(`Created: ${new Date(lastExec.$createdAt).toLocaleString()}`);
    console.log(`Duration: ${lastExec.duration}s`);
    console.log('');

    console.log('📥 Request (what was sent to function):');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    if (lastExec.requestBody) {
      try {
        const body = JSON.parse(lastExec.requestBody);
        console.log(JSON.stringify(body, null, 2));
      } catch {
        console.log(lastExec.requestBody);
      }
    } else {
      console.log('(no request body)');
    }
    console.log('');

    console.log('📤 Response:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    if (lastExec.responseBody) {
      try {
        const response = JSON.parse(lastExec.responseBody);
        console.log(JSON.stringify(response, null, 2));
      } catch {
        console.log(lastExec.responseBody);
      }
    } else {
      console.log('(no response body)');
    }
    console.log('');

    console.log('📜 Logs:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    if (lastExec.logs) {
      console.log(lastExec.logs);
    } else {
      console.log('(no logs)');
    }
    console.log('');

    console.log('⚠️  Errors:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    if (lastExec.errors) {
      console.log(lastExec.errors);
    } else {
      console.log('(no errors logged)');
    }
    console.log('');

    // Try to diagnose the issue
    console.log('💡 Diagnosis:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    if (lastExec.responseStatusCode === 500) {
      console.log('⚠️  Internal Server Error (500)');
      console.log('');
      console.log('Common causes:');
      console.log('  1. Missing environment variables in function settings');
      console.log('  2. Python dependencies not installed correctly');
      console.log('  3. File not found in storage bucket');
      console.log('  4. Invalid DICOM file format');
      console.log('');
      console.log('Check the logs above for specific error messages.');
    }

    console.log('\n🔗 View in Console:');
    console.log(`https://syd.cloud.appwrite.io/console/project-${PROJECT_ID}/functions/${FUNCTION_ID}/executions/${lastExec.$id}`);

  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

getLastExecution();
