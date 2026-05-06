#!/usr/bin/env python3
"""
Helper script to prepare and upload trained models to Appwrite Storage

This script:
1. Locates the trained model weights from jointwise-parttwo
2. Uploads them to Appwrite Storage with predictable file IDs
3. Outputs the file IDs for use in function configuration
"""

import os
import sys
import json
import argparse
from pathlib import Path

import requests


def upload_file_to_appwrite(endpoint: str, project_id: str, api_key: str, 
                            bucket_id: str, file_path: Path, file_id: str) -> dict:
    """Upload a file to Appwrite Storage with a specific file ID"""
    url = f"{endpoint}/v1/storage/buckets/{bucket_id}/files"
    headers = {
        'X-Appwrite-Project': project_id,
        'X-Appwrite-Key': api_key,
    }
    
    with open(file_path, 'rb') as f:
        files = {
            'file': (file_path.name, f, 'application/octet-stream')
        }
        data = {
            'fileId': file_id
        }
        
        print(f"Uploading {file_path.name} to Appwrite Storage...")
        resp = requests.post(url, headers=headers, files=files, data=data, timeout=300)
        resp.raise_for_status()
        return resp.json()


def find_model_weights(project_dir: Path) -> dict:
    """Find trained model weights in the project directory"""
    models = {}
    
    # Look for final model weights
    for family in ['xception', 'resnext', 'densenet', 'efficientnet']:
        final_dir = project_dir / f"{family}_final" / "weights"
        
        if (final_dir / "best.pt").exists():
            models[family] = final_dir / "best.pt"
        elif (final_dir / "last.pt").exists():
            models[family] = final_dir / "last.pt"
        else:
            print(f"Warning: No weights found for {family} in {final_dir}", file=sys.stderr)
    
    # Look for meta-learner
    meta_path = project_dir / "meta_stack.pkl"
    if meta_path.exists():
        models['meta'] = meta_path
    else:
        print(f"Warning: Meta-learner not found at {meta_path}", file=sys.stderr)
    
    return models


def main():
    parser = argparse.ArgumentParser(
        description="Upload trained models to Appwrite Storage"
    )
    parser.add_argument(
        '--project-dir',
        type=Path,
        default=Path('../../../jointwise-parttwo/runs/classic_train_stack'),
        help='Path to the training project directory'
    )
    parser.add_argument(
        '--endpoint',
        default=os.environ.get('APPWRITE_ENDPOINT', 'https://cloud.appwrite.io'),
        help='Appwrite endpoint URL'
    )
    parser.add_argument(
        '--project-id',
        default=os.environ.get('APPWRITE_PROJECT_ID'),
        help='Appwrite project ID'
    )
    parser.add_argument(
        '--api-key',
        default=os.environ.get('APPWRITE_API_KEY'),
        help='Appwrite API key'
    )
    parser.add_argument(
        '--bucket-id',
        default=os.environ.get('MODELS_BUCKET_ID'),
        help='Appwrite bucket ID for models'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Show what would be uploaded without actually uploading'
    )
    
    args = parser.parse_args()
    
    # Validate inputs
    if not args.dry_run:
        if not args.project_id or not args.api_key or not args.bucket_id:
            print("Error: Missing required parameters (project-id, api-key, bucket-id)", file=sys.stderr)
            print("Set via command line or environment variables:", file=sys.stderr)
            print("  APPWRITE_PROJECT_ID, APPWRITE_API_KEY, MODELS_BUCKET_ID", file=sys.stderr)
            sys.exit(1)
    
    # Find models
    project_dir = args.project_dir.resolve()
    if not project_dir.exists():
        print(f"Error: Project directory not found: {project_dir}", file=sys.stderr)
        sys.exit(1)
    
    print(f"Looking for models in: {project_dir}")
    models = find_model_weights(project_dir)
    
    if not models:
        print("Error: No model weights found", file=sys.stderr)
        sys.exit(1)
    
    print(f"\nFound {len(models)} model files:")
    for name, path in models.items():
        size_mb = path.stat().st_size / (1024 * 1024)
        print(f"  {name}: {path.name} ({size_mb:.1f} MB)")
    
    if args.dry_run:
        print("\nDry run - no files uploaded")
        return
    
    # Upload models
    uploaded = {}
    print("\nUploading models to Appwrite Storage...")
    
    for name, path in models.items():
        file_id = f"jointwise_{name}_model"
        
        try:
            result = upload_file_to_appwrite(
                args.endpoint.rstrip('/'),
                args.project_id,
                args.api_key,
                args.bucket_id,
                path,
                file_id
            )
            
            uploaded[name] = {
                'fileId': result['$id'],
                'fileName': result['name'],
                'size': result['sizeOriginal']
            }
            print(f"  ✓ {name}: {result['$id']}")
            
        except requests.exceptions.HTTPError as e:
            if e.response.status_code == 409:
                print(f"  ⚠ {name}: File already exists (use Appwrite Console to delete if needed)")
            else:
                print(f"  ✗ {name}: Upload failed - {e}", file=sys.stderr)
        except Exception as e:
            print(f"  ✗ {name}: Upload failed - {e}", file=sys.stderr)
    
    # Save configuration
    if uploaded:
        config_path = Path('model_config.json')
        with open(config_path, 'w') as f:
            json.dump({
                'models': uploaded,
                'environment_variables': {
                    'XCEPTION_MODEL_ID': uploaded.get('xception', {}).get('fileId', ''),
                    'RESNEXT_MODEL_ID': uploaded.get('resnext', {}).get('fileId', ''),
                    'DENSENET_MODEL_ID': uploaded.get('densenet', {}).get('fileId', ''),
                    'EFFICIENTNET_MODEL_ID': uploaded.get('efficientnet', {}).get('fileId', ''),
                    'META_MODEL_ID': uploaded.get('meta', {}).get('fileId', ''),
                }
            }, f, indent=2)
        
        print(f"\n✓ Configuration saved to {config_path}")
        print("\nEnvironment variables for Appwrite function:")
        print("-" * 50)
        for key, value in uploaded.items():
            env_key = f"{key.upper()}_MODEL_ID"
            if key == 'meta':
                env_key = 'META_MODEL_ID'
            print(f"{env_key}={value['fileId']}")
        print("-" * 50)


if __name__ == '__main__':
    main()
