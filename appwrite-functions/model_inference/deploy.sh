#!/bin/bash

# Deployment script for model inference Appwrite function

set -e

SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
ARCHIVE_NAME="model_inference.tar.gz"

echo "📦 Packaging model inference function..."

cd "$SCRIPT_DIR"

# Create tarball with required files
tar -czf "$ARCHIVE_NAME" \
    main.py \
    requirements.txt \
    README.md

echo "✅ Created $ARCHIVE_NAME"
echo ""
echo "📋 Next steps:"
echo "1. Go to Appwrite Console → Functions"
echo "2. Create or select the 'model-inference' function"
echo "3. Upload $ARCHIVE_NAME as a new deployment"
echo "4. Configure environment variables (see README.md)"
echo "5. Activate the deployment"
echo ""
echo "📝 Don't forget to:"
echo "   - Upload model files using upload_models.py"
echo "   - Set model file IDs in function environment variables"
echo "   - Configure buckets (PNG, models, outputs)"
echo ""
echo "For integration guide, see INTEGRATION.md"
