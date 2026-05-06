import sys
import os
import json
import tempfile
import traceback
from typing import Optional

import requests
from PIL import Image
import numpy as np
import pydicom


def appwrite_get_file(endpoint: str, project: str, api_key: str, bucket_id: str, file_id: str) -> bytes:
	url = f"{endpoint}/v1/storage/buckets/{bucket_id}/files/{file_id}/view"
	headers = {
		'X-Appwrite-Project': project,
		'X-Appwrite-Key': api_key,
	}
	resp = requests.get(url, headers=headers, stream=True, timeout=30)
	resp.raise_for_status()
	return resp.content

def appwrite_upload_file(endpoint: str, project: str, api_key: str, bucket_id: str, file_path: str, file_name: str, file_id: Optional[str] = None) -> dict:
	# Use Appwrite multipart upload endpoint
	url = f"{endpoint}/v1/storage/buckets/{bucket_id}/files"
	headers = {
		'X-Appwrite-Project': project,
		'X-Appwrite-Key': api_key,
	}
	with open(file_path, 'rb') as f:
		files = {
			'file': (file_name, f, 'image/png')
		}
		data = {
			'fileId': file_id if file_id else 'unique()'
		}
		resp = requests.post(url, headers=headers, files=files, data=data, timeout=60)
	resp.raise_for_status()
	return resp.json()

def dicom_to_png_bytes(dicom_bytes: bytes, force_8bit=True) -> bytes:
	# Read DICOM from bytes
	ds = pydicom.dcmread(pydicom.filebase.DicomBytesIO(dicom_bytes), force=True)

	# Try common pixel array retrieval
	try:
		arr = ds.pixel_array
	except Exception:
		# Some DICOMs might be encapsulated or multi-frame; try to get pixel data raw
		if hasattr(ds, 'PixelData'):
			arr = pydicom.pixel_data_handlers.util.apply_modality_lut(ds.pixel_array, ds)
		else:
			raise

	# If multi-frame, take the first frame
	if arr.ndim == 3:
		arr = arr[0]

	# Normalize to 0-255
	if arr.dtype != np.uint8:
		# scale
		arr = arr.astype(np.float32)
		arr -= np.min(arr)
		if np.max(arr) > 0:
			arr /= np.max(arr)
		arr = (arr * 255.0).astype(np.uint8)

	# If grayscale, convert to RGB
	if arr.ndim == 2:
		mode = 'L'
		pil = Image.fromarray(arr, mode)
		pil = pil.convert('RGB')
	elif arr.ndim == 3 and arr.shape[2] == 3:
		pil = Image.fromarray(arr)
	else:
		# fallback
		pil = Image.fromarray(arr.astype(np.uint8))
		pil = pil.convert('RGB')

	out = tempfile.NamedTemporaryFile(delete=False, suffix='.png')
	pil.save(out, format='PNG')
	out.close()
	with open(out.name, 'rb') as f:
		data = f.read()
	os.unlink(out.name)
	return data

def update_study_files(webapp_url: str, study_id: str, png_file_id: str) -> dict:
	"""Call the Next.js API to update the study's fileIds array with the new PNG file ID"""
	url = f"{webapp_url}/api/update-study-files"
	try:
		resp = requests.post(url, json={
			'studyId': study_id,
			'pngFileId': png_file_id
		}, timeout=30)
		return resp.json()
	except Exception as e:
		print(f"Warning: Failed to update study files via API: {e}", file=sys.stderr)
		return {'success': False, 'error': str(e)}

def main(context):
	# Appwrite Functions receive the payload in different ways
	# Try multiple methods to get the input
	inp = {}
	
	try:
		# Method 1: bodyJson (parsed JSON)
		if hasattr(context.req, 'bodyJson') and context.req.bodyJson:
			inp = context.req.bodyJson
			context.log(f"Got input from bodyJson")
		# Method 2: body as string
		elif hasattr(context.req, 'body') and context.req.body:
			body_str = context.req.body
			context.log(f"Got body string: {body_str[:200]}")
			inp = json.loads(body_str) if body_str else {}
		# Method 3: bodyRaw
		elif hasattr(context.req, 'bodyRaw') and context.req.bodyRaw:
			inp = json.loads(context.req.bodyRaw)
			context.log(f"Got input from bodyRaw")
		else:
			context.log(f"No body found in context.req. Available attributes: {dir(context.req)}")
	except Exception as e:
		context.error(f"Error parsing body: {e}")
		context.log(f"Body content: {getattr(context.req, 'body', 'N/A')}")
	
	context.log(f"Received input: {json.dumps(inp)}")
	context.log(f"Environment APPWRITE_API_KEY exists: {bool(os.environ.get('APPWRITE_API_KEY'))}")
	
	# Allow env defaults (since payload is empty, we rely on these)
	endpoint = inp.get('endpoint') or os.environ.get('APPWRITE_ENDPOINT') or os.environ.get('NEXT_PUBLIC_APPWRITE_ENDPOINT') or 'https://cloud.appwrite.io'
	project = inp.get('projectId') or os.environ.get('APPWRITE_PROJECT_ID') or os.environ.get('NEXT_PUBLIC_APPWRITE_PROJECT_ID')
	api_key = inp.get('apiKey') or os.environ.get('APPWRITE_API_KEY')
	bucket_id = inp.get('bucketId') or os.environ.get('APPWRITE_STORAGE_ID') or os.environ.get('NEXT_PUBLIC_APPWRITE_STORAGE_ID')
	file_id = inp.get('fileId')  # THIS MUST come from payload, not env
	study_id = inp.get('studyId')  # Study document ID
	webapp_url = inp.get('webappUrl') or os.environ.get('NEXT_PUBLIC_WEBAPP_URL') or 'http://localhost:3000'
	output_filename = inp.get('outputFilename')
	
	context.log(f"Parsed params - project: {bool(project)}, api_key: {bool(api_key)}, bucket: {bool(bucket_id)}, file: {bool(file_id)}")

	if not project or not api_key or not bucket_id or not file_id:
		return context.res.json({
			'success': False,
			'message': 'Missing required parameter (projectId, apiKey, bucketId, fileId).',
		}, 400)

	if not output_filename:
		output_filename = f"{file_id}.png"
	
	# Create a predictable PNG file ID based on the DICOM file ID
	png_file_id = f"{file_id}_png"

	try:
		# Download DICOM
		dicom_bytes = appwrite_get_file(endpoint.rstrip('/'), project, api_key, bucket_id, file_id)

		# Convert to PNG bytes
		png_bytes = dicom_to_png_bytes(dicom_bytes)

		# Write to temp file
		tmp = tempfile.NamedTemporaryFile(delete=False, suffix='.png')
		tmp.write(png_bytes)
		tmp.flush()
		tmp.close()

		# Upload PNG with predictable file ID
		upload_resp = appwrite_upload_file(endpoint.rstrip('/'), project, api_key, bucket_id, tmp.name, output_filename, png_file_id)

		os.unlink(tmp.name)

		# If we have a study ID, update the study document with the new PNG file ID
		uploaded_png_file_id = upload_resp.get('$id')
		update_result = {}
		if study_id and uploaded_png_file_id:
			update_result = update_study_files(webapp_url, study_id, uploaded_png_file_id)

		return context.res.json({
			'success': True,
			'message': 'Converted and uploaded PNG',
			'upload': upload_resp,
			'studyUpdate': update_result
		})
	except Exception as e:
		tb = traceback.format_exc()
		return context.res.json({
			'success': False,
			'message': str(e),
			'trace': tb
		}, 500)