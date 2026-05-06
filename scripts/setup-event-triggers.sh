#!/bin/bash

# Event Trigger Setup Script for DICOM to PNG Function
# This script helps you set up automatic event triggers in Appwrite

echo "╔════════════════════════════════════════════════════════════════╗"
echo "║        DICOM to PNG Function - Event Trigger Setup            ║"
echo "╚════════════════════════════════════════════════════════════════╝"
echo ""

# Load environment variables
if [ -f .env.local ]; then
    export $(cat .env.local | grep -v '^#' | xargs)
fi

PROJECT_ID="${NEXT_PUBLIC_APPWRITE_PROJECT_ID}"
FUNCTION_ID="${NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID:-dicom-to-png}"
BUCKET_ID="${NEXT_PUBLIC_APPWRITE_STORAGE_ID}"

echo "📋 Current Configuration:"
echo "   Project ID:  ${PROJECT_ID}"
echo "   Function ID: ${FUNCTION_ID}"
echo "   Bucket ID:   ${BUCKET_ID}"
echo ""

# Step 1: Backup and update function
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 1: Update Function with Event Trigger Support"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

cd appwrite-functions/convert_dicom_to_png

if [ -f main.py ]; then
    echo "📦 Backing up current main.py..."
    cp main.py main_backup_$(date +%Y%m%d_%H%M%S).py
    echo "   ✓ Backup created"
fi

if [ -f main_with_event_filter.py ]; then
    echo "📝 Updating main.py with event-aware version..."
    cp main_with_event_filter.py main.py
    echo "   ✓ main.py updated"
else
    echo "⚠️  main_with_event_filter.py not found!"
    echo "   Using existing main.py (may not work with event triggers)"
fi

echo ""
echo "📦 Creating deployment package..."
tar -czf convert_dicom_to_png.tar.gz main.py requirements.txt

if [ -f convert_dicom_to_png.tar.gz ]; then
    SIZE=$(du -h convert_dicom_to_png.tar.gz | cut -f1)
    echo "   ✓ Package created: convert_dicom_to_png.tar.gz ($SIZE)"
else
    echo "   ✗ Failed to create package"
    exit 1
fi

cd ../..

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 2: Deploy to Appwrite"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📤 Upload the package to Appwrite:"
echo ""
echo "   1. Go to: https://syd.cloud.appwrite.io/console/project-${PROJECT_ID}/functions/${FUNCTION_ID}"
echo "   2. Click: Deployments → Create Deployment"
echo "   3. Upload: appwrite-functions/convert_dicom_to_png/convert_dicom_to_png.tar.gz"
echo "   4. Entrypoint: main.py"
echo "   5. Runtime: python-3.11"
echo "   6. Click: Deploy"
echo ""

read -p "Press Enter when deployment is complete..."

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 3: Configure Event Trigger"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🎯 Set up automatic triggering:"
echo ""
echo "   1. Go to: Settings → Events"
echo "   2. Click: Add Event"
echo "   3. Enter pattern:"
echo ""
echo "      buckets.${BUCKET_ID}.files.*.create"
echo ""
echo "   4. Click: Add"
echo ""

read -p "Press Enter when event trigger is configured..."

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "STEP 4: Test the Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🧪 Testing instructions:"
echo ""
echo "   1. Upload a DICOM file (.dcm) through your app"
echo "   2. Check function executions in Appwrite Console"
echo "   3. Expected result: Function runs and converts to PNG"
echo ""
echo "   4. Upload a non-DICOM file (e.g., .jpg)"
echo "   5. Expected result: Function runs but exits with 'Skipped'"
echo ""
echo "   View executions:"
echo "   https://syd.cloud.appwrite.io/console/project-${PROJECT_ID}/functions/${FUNCTION_ID}/executions"
echo ""

read -p "Would you like to run a test now? (y/N) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "Opening test page..."
    echo "You can upload files from your app to test the trigger."
    
    # Check if dev server is running
    if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null ; then
        echo ""
        echo "✓ Dev server is running on http://localhost:3000"
        echo "  Navigate to the upload page to test"
    else
        echo ""
        echo "⚠️  Dev server is not running"
        echo "   Start it with: npm run dev"
    fi
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Setup Complete!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📚 Documentation:"
echo "   - EVENT_TRIGGERS_GUIDE.md - Detailed explanation"
echo "   - EVENT_TRIGGERS_QUICKREF.md - Quick reference"
echo ""
echo "🔍 Troubleshooting:"
echo "   - Check function executions in Appwrite Console"
echo "   - View logs for detailed error messages"
echo "   - Ensure environment variables are set in function settings"
echo ""
echo "Happy coding! 🚀"
echo ""
