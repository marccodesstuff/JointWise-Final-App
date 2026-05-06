#!/usr/bin/env node

/**
 * Check Appwrite function executions to debug why PNG wasn't created
 * 
 * Usage: node scripts/check-function-executions.mjs [functionId]
 */

import { Client, Functions } from 'node-appwrite';
import * as dotenv from 'dotenv';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local', override: true });

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1';
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const apiKey = process.env.APPWRITE_API_KEY;
const functionId = process.argv[2] || process.env.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID || 'dicom-to-png';

if (!projectId || !apiKey) {
  console.error('❌ Missing environment variables');
  process.exit(1);
}

const client = new Client()
  .setEndpoint(endpoint)
  .setProject(projectId)
  .setKey(apiKey);

const functions = new Functions(client);

async function main() {
  try {
    console.log(`\n🔍 Checking executions for function: ${functionId}\n`);
    
    // Get recent executions
    const executions = await functions.listExecutions(functionId);
    
    if (executions.total === 0) {
      console.log('❌ No executions found!');
      console.log('\nPossible reasons:');
      console.log('1. Function is not being triggered automatically');
      console.log('2. Function trigger/webhook is not configured');
      console.log('3. Function was never executed');
      console.log('\nNext steps:');
      console.log('- Check Appwrite Console → Functions → Settings → Events');
      console.log('- Verify trigger is set for file uploads');
      console.log('- Try manually executing the function');
      return;
    }
    
    console.log(`✅ Found ${executions.total} execution(s)\n`);
    
    // Show most recent executions
    executions.executions.slice(0, 5).forEach((execution, index) => {
      console.log(`${'='.repeat(60)}`);
      console.log(`Execution #${index + 1}`);
      console.log(`${'='.repeat(60)}`);
      console.log(`ID: ${execution.$id}`);
      console.log(`Status: ${execution.status}`);
      console.log(`Created: ${new Date(execution.$createdAt).toLocaleString()}`);
      console.log(`Duration: ${execution.duration || 'N/A'}s`);
      
      if (execution.status === 'failed') {
        console.log(`\n❌ FAILED`);
        console.log(`Response:`);
        console.log(execution.response || execution.stderr || 'No error details');
      } else if (execution.status === 'completed') {
        console.log(`\n✅ COMPLETED`);
        console.log(`Response:`);
        try {
          const response = JSON.parse(execution.response);
          console.log(JSON.stringify(response, null, 2));
        } catch {
          console.log(execution.response);
        }
      } else {
        console.log(`\n⏳ Status: ${execution.status}`);
      }
      
      if (execution.stderr) {
        console.log(`\nStderr:`);
        console.log(execution.stderr);
      }
      
      if (execution.stdout) {
        console.log(`\nStdout:`);
        console.log(execution.stdout);
      }
      
      console.log('');
    });
    
  } catch (error) {
    if (error.code === 404) {
      console.error(`❌ Function "${functionId}" not found!`);
      console.error('\nPlease check:');
      console.error('1. Function ID is correct');
      console.error('2. Function exists in Appwrite Console');
      console.error('3. Environment variable NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID');
    } else {
      console.error('❌ Error:', error.message);
    }
    process.exit(1);
  }
}

main();
