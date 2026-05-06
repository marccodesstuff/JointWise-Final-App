#!/bin/bash

# Script to create site variables in Appwrite Sites
# Make sure you have the Appwrite CLI installed and logged in
# Usage: ./setup-site-variables.sh <site-id>

SITE_ID="$1"

if [ -z "$SITE_ID" ]; then
  echo "❌ Error: Site ID is required"
  echo "Usage: ./setup-site-variables.sh <site-id>"
  echo ""
  echo "To get your site ID:"
  echo "  1. Go to Appwrite Console → Sites"
  echo "  2. Click on your site"
  echo "  3. The site ID is in the URL or Settings page"
  exit 1
fi

echo "🔧 Setting up Site Variables for Site ID: $SITE_ID"
echo ""

# Load API key from .env.local
if [ -f .env.local ]; then
  source .env.local
else
  echo "⚠️  Warning: .env.local not found"
  echo "Please enter your APPWRITE_API_KEY manually:"
  read -s APPWRITE_API_KEY
fi

if [ -z "$APPWRITE_API_KEY" ]; then
  echo "❌ Error: APPWRITE_API_KEY is required"
  exit 1
fi

echo "📝 Creating site variable: APPWRITE_API_KEY"
appwrite sites createVariable \
  --siteId "$SITE_ID" \
  --key "APPWRITE_API_KEY" \
  --value "$APPWRITE_API_KEY" \
  --secret true

echo ""
echo "✅ Site variables created successfully!"
echo ""
echo "Next steps:"
echo "  1. Go to Appwrite Console → Sites → Your Site"
echo "  2. Trigger a new deployment or redeploy"
echo "  3. The APPWRITE_API_KEY will be available during build and runtime"
