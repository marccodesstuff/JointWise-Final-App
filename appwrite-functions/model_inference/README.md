# Model Inference Appwrite Function

This Appwrite function performs knee tear detection inference using an ensemble of 4 YOLO models and a meta-learner stacking model.

**✅ Updated to use modern Appwrite Functions context-based API**

## Overview

The function:
1. Downloads a PNG image from Appwrite Storage
2. Loads 4 base YOLO models (Xception, ResNeXt, DenseNet, EfficientNet)
3. Runs inference with each model
4. Groups predictions across models using IoU clustering
5. Applies a meta-learner (Logistic Regression) to fuse predictions
6. Filters by confidence threshold and applies NMS
7. Saves predictions as JSON to Appwrite Storage

## Architecture

Based on the `jointwise-parttwo` training code, the system uses:
- **4 Base Models**: Custom FPN-based YOLO detectors with different backbones
- **Meta-Learner**: Logistic Regression trained on validation set to fuse predictions
- **Classes**: ACL Tear (0), Meniscus Tear (1)

## Modern Appwrite Functions Format

This function uses the **context-based API** (not stdin/stdout):

```python
def main(context):
    # Parse input from context
    inp = json.loads(context.req.body) if context.req.body else {}
    
    # ... your logic ...
    
    # Return success response
    return context.res.json({
        'success': True,
        'message': 'Model inference completed successfully',
        'predictions': final_preds
    })
    
    # Return error response with status code
    return context.res.json({
        'success': False,
        'message': 'Error message'
    }, 500)
```

## Setup

### 1. Upload Models to Appwrite Storage

Create a bucket called `jointwise-models` and upload:
- `xception.pt` - Xception FPN model
- `resnext.pt` - ResNeXt FPN model  
- `densenet.pt` - DenseNet FPN model
- `efficientnet.pt` - EfficientNet FPN model
- `meta_stack.pkl` - Meta-learner model

**Note**: These files should be copied from your `jointwise-parttwo/runs/classic_train_stack/` directory after training.

### 2. Create Output Bucket

Create a bucket called `jointwise-model-outputs` where prediction JSONs will be stored.

### 3. Configure Environment Variables

Set these environment variables in your Appwrite function:

```bash
APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your_project_id
APPWRITE_API_KEY=your_api_key

# Bucket IDs
PNG_BUCKET_ID=your_png_bucket_id
MODELS_BUCKET_ID=your_models_bucket_id
OUTPUT_BUCKET_ID=your_output_bucket_id

# Model File IDs (get these after uploading models)
XCEPTION_MODEL_ID=file_id_of_xception_pt
RESNEXT_MODEL_ID=file_id_of_resnext_pt
DENSENET_MODEL_ID=file_id_of_densenet_pt
EFFICIENTNET_MODEL_ID=file_id_of_efficientnet_pt
META_MODEL_ID=file_id_of_meta_stack_pkl
```

### 4. Deploy Function

```bash
# Package the function
cd appwrite-functions/model_inference
tar -czf ../model_inference.tar.gz .

# Or use the deploy script
./deploy.sh

# Deploy via Appwrite Console or CLI
appwrite functions createDeployment \
  --functionId=your_function_id \
  --code=../model_inference.tar.gz \
  --activate=true
```

**Important**: 
- **Entrypoint**: `main.py` (not `src/main.py`)
- **Runtime**: `python-3.11` or `python-3.12`
- **Timeout**: 300 seconds (5 minutes) minimum
- **Memory**: 4096 MB (4GB) recommended

## Usage

### Input Parameters (JSON Body)

The function accepts JSON via `context.req.body`:

```json
{
  "pngFileId": "file_id_of_png_image",
  "studyId": "study_document_id"
}
```

Optional parameters (if not using environment variables):

```json
{
  "pngFileId": "required",
  "studyId": "required",
  "projectId": "appwrite_project_id",
  "apiKey": "appwrite_api_key",
  "pngBucketId": "bucket_with_png",
  "modelsBucketId": "bucket_with_models",
  "outputBucketId": "bucket_for_outputs"
}
```

Most parameters can be set as environment variables. Only `pngFileId` and `studyId` need to be passed at runtime.

### Calling the Function

```typescript
// From Next.js API route or client
const response = await fetch(
  `${APPWRITE_ENDPOINT}/v1/functions/${FUNCTION_ID}/executions`,
  {
    method: 'POST',
    headers: {
      'X-Appwrite-Project': PROJECT_ID,
      'X-Appwrite-Key': API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pngFileId: 'your_png_file_id',
      studyId: 'your_study_id'
    })
  }
);

const execution = await response.json();
// Check execution.responseBody for results
```

### Output Format

The function returns a JSON with predictions:

```json
{
  "success": true,
  "message": "Model inference completed successfully",
  "outputFileId": "generated_file_id",
  "numPredictions": 2,
  "predictions": [
    {
      "cls": 0,
      "class_name": "ACL Tear",
      "box": [123.4, 234.5, 345.6, 456.7],
      "conf": 0.85
    },
    {
      "cls": 1,
      "class_name": "Meniscus Tear",
      "box": [234.5, 345.6, 456.7, 567.8],
      "conf": 0.78
    }
  ]
}
```

The predictions are also saved to the output bucket as `{pngFileId}_predictions.json`.

## Integration with Web App

In your Next.js app, call this function after the DICOM to PNG conversion:

```typescript
// After DICOM is converted to PNG
const pngFileId = `${dicomFileId}_png`;

// Call model inference function
const inferenceResponse = await fetch(
  `${APPWRITE_ENDPOINT}/v1/functions/${INFERENCE_FUNCTION_ID}/executions`,
  {
    method: 'POST',
    headers: {
      'X-Appwrite-Project': PROJECT_ID,
      'X-Appwrite-Key': API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pngFileId: pngFileId,
      studyId: studyId,
    }),
  }
);

const result = await inferenceResponse.json();
// result.responseBody contains the predictions
```

## File Naming Convention

Following the same pattern as PNG files:
- Input: `{dicomFileId}_png` (PNG file)
- Output: `{pngFileId}_predictions` (JSON file)

This makes it easy to track which predictions correspond to which images and studies.

## Configuration

Key parameters (can be adjusted in `main.py`):

```python
NUM_CLASSES = 2
CLASS_NAMES = ["ACL Tear", "Meniscus Tear"]
IMG_SIZE = 320
GROUP_IOU = 0.45              # IoU threshold for grouping boxes
NMS_IOU = 0.5                 # NMS IoU threshold
HIGH_PRECISION_CONF_THR = 0.2 # Confidence threshold filter
```

## Requirements

- Python 3.8+
- PyTorch (CPU or GPU)
- Ultralytics YOLO
- timm (for custom backbones)
- scikit-learn (for meta-learner)
- NumPy, Pillow, requests

See `requirements.txt` for exact versions.

## Troubleshooting

### Model Loading Issues

If you see errors loading models, ensure:
1. The model files are from the correct training run
2. The custom backbone classes match the trained models
3. Torch can find the custom modules (they're registered in the script)

### Memory Issues

The function loads 4 large models + meta-learner. Ensure your Appwrite function has sufficient memory:
- Recommended: 4GB+ RAM
- GPU optional but recommended for faster inference

### Timeout Issues

If inference takes too long:
1. Increase function timeout in Appwrite settings
2. Use GPU-enabled runtime if available
3. Consider batching multiple images in a single execution

## Notes

- The function processes one image at a time
- Models are downloaded from storage on each execution (caching possible with volumes)
- Output JSON follows the same structure as training predictions
- Confidence scores are from the meta-learner, not individual models
