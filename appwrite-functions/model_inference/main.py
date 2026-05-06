#!/usr/bin/env python3
"""
Appwrite Function: Model Inference for Knee Tear Detection

This function performs inference using 4 base YOLO models and a meta-learner stacking model.
It processes PNG images from Appwrite Storage, runs inference, and saves predictions to JSON.

Uses Appwrite Functions context-based API (modern format).

NOTE: PyTorch models are disabled for Appwrite deployment. Returns placeholder predictions.
"""

import os
import json
import tempfile
import pickle
import traceback
import math
from pathlib import Path
from typing import Dict, List, Tuple, Optional, Any
from itertools import combinations

import requests
import numpy as np

# PyTorch not available in Alpine Linux - using placeholder mode
PYTORCH_AVAILABLE = False
try:
    import torch
    import torch.nn as nn
    PYTORCH_AVAILABLE = True
except ImportError:
    pass


def appwrite_get_file(endpoint: str, project: str, api_key: str, bucket_id: str, file_id: str) -> bytes:
    """Download file from Appwrite Storage"""
    url = f"{endpoint}/v1/storage/buckets/{bucket_id}/files/{file_id}/view"
    headers = {
        'X-Appwrite-Project': project,
        'X-Appwrite-Key': api_key,
    }
    resp = requests.get(url, headers=headers, stream=True, timeout=60)
    resp.raise_for_status()
    return resp.content


def appwrite_upload_json(endpoint: str, project: str, api_key: str, bucket_id: str, 
                         json_data: dict, file_name: str, file_id: Optional[str] = None) -> dict:
    """Upload JSON file to Appwrite Storage"""
    url = f"{endpoint}/v1/storage/buckets/{bucket_id}/files"
    headers = {
        'X-Appwrite-Project': project,
        'X-Appwrite-Key': api_key,
    }
    
    # Create temporary JSON file
    tmp = tempfile.NamedTemporaryFile(mode='w', delete=False, suffix='.json')
    json.dump(json_data, tmp, indent=2)
    tmp.close()
    
    try:
        with open(tmp.name, 'rb') as f:
            files = {
                'file': (file_name, f, 'application/json')
            }
            data = {
                'fileId': file_id if file_id else 'unique()'
            }
            resp = requests.post(url, headers=headers, files=files, data=data, timeout=60)
        resp.raise_for_status()
        return resp.json()
    finally:
        os.unlink(tmp.name)


# =====================
# Model Architecture Classes (from jointwise-parttwo)
# =====================

def _ensure_no_inplace(m):
    """Ensure no inplace operations in activation layers"""
    if isinstance(m, (nn.SiLU, nn.ReLU)):
        m.inplace = False


class _ConvBNAct(nn.Sequential):
    """Convolution + BatchNorm + Activation block"""
    def __init__(self, in_ch, out_ch, k=1, s=1, p=None, act=True):
        if p is None: 
            p = (k - 1) // 2
        layers = [nn.Conv2d(in_ch, out_ch, k, s, p, bias=False), nn.BatchNorm2d(out_ch)]
        if act: 
            layers.append(nn.SiLU(inplace=False))
        super().__init__(*layers)


class _FPN(nn.Module):
    """Feature Pyramid Network"""
    def __init__(self, c3, c4, c5, out=256):
        super().__init__()
        self.l3 = _ConvBNAct(c3, out, k=1, act=False)
        self.l4 = _ConvBNAct(c4, out, k=1, act=False)
        self.l5 = _ConvBNAct(c5, out, k=1, act=False)
        self.o3 = _ConvBNAct(out, out, k=3)
        self.o4 = _ConvBNAct(out, out, k=3)
        self.o5 = _ConvBNAct(out, out, k=3)

    def forward(self, c3, c4, c5):
        p5 = self.l5(c5)
        p4 = self.l4(c4) + nn.functional.interpolate(p5, size=c4.shape[-2:], mode="nearest")
        p3 = self.l3(c3) + nn.functional.interpolate(p4, size=c3.shape[-2:], mode="nearest")
        return [self.o3(p3), self.o4(p4), self.o5(p5)]


def _timm_feats(name, in_chans=1, pretrained=True):
    """Create timm feature extractor"""
    import timm
    m = timm.create_model(name, features_only=True, in_chans=in_chans,
                         pretrained=pretrained, out_indices=(2, 3, 4), act_layer=nn.SiLU)
    for mod in m.modules():
        _ensure_no_inplace(mod)
    return m


# Custom FPN Backbone Classes
class XceptionFPN(nn.Module):
    def __init__(self, name="xception41", pretrained=True, out_channels=256):
        super().__init__()
        self.backbone = _timm_feats(name, in_chans=1, pretrained=pretrained)
        c3, c4, c5 = self.backbone.feature_info.channels()
        self.neck = _FPN(c3, c4, c5, out_channels)
        self.c2 = [out_channels] * 3
    
    def forward(self, x):
        if x.shape[1] != 1:
            x = x.mean(1, keepdim=True)
        c3, c4, c5 = self.backbone(x)
        p3, p4, p5 = self.neck(c3.contiguous(), c4.contiguous(), c5.contiguous())
        return [p3, p4, p5]


class ResNeXtFPN(nn.Module):
    def __init__(self, name="resnext50_32x4d", pretrained=True, out_channels=256):
        super().__init__()
        self.backbone = _timm_feats(name, in_chans=1, pretrained=pretrained)
        c3, c4, c5 = self.backbone.feature_info.channels()
        self.neck = _FPN(c3, c4, c5, out_channels)
        self.c2 = [out_channels] * 3
    
    def forward(self, x):
        if x.shape[1] != 1:
            x = x.mean(1, keepdim=True)
        c3, c4, c5 = self.backbone(x)
        p3, p4, p5 = self.neck(c3.contiguous(), c4.contiguous(), c5.contiguous())
        return [p3, p4, p5]


class DenseNetFPN(nn.Module):
    def __init__(self, name="densenet121", pretrained=True, out_channels=256):
        super().__init__()
        self.backbone = _timm_feats(name, in_chans=1, pretrained=pretrained)
        c3, c4, c5 = self.backbone.feature_info.channels()
        self.neck = _FPN(c3, c4, c5, out_channels)
        self.c2 = [out_channels] * 3
    
    def forward(self, x):
        if x.shape[1] != 1:
            x = x.mean(1, keepdim=True)
        c3, c4, c5 = self.backbone(x)
        p3, p4, p5 = self.neck(c3.contiguous(), c4.contiguous(), c5.contiguous())
        return [p3, p4, p5]


class EfficientNetFPN(nn.Module):
    def __init__(self, name="efficientnet_b0", pretrained=True, out_channels=256):
        super().__init__()
        self.backbone = _timm_feats(name, in_chans=1, pretrained=pretrained)
        c3, c4, c5 = self.backbone.feature_info.channels()
        self.neck = _FPN(c3, c4, c5, out_channels)
        self.c2 = [out_channels] * 3
    
    def forward(self, x):
        if x.shape[1] != 1:
            x = x.mean(1, keepdim=True)
        c3, c4, c5 = self.backbone(x)
        p3, p4, p5 = self.neck(c3.contiguous(), c4.contiguous(), c5.contiguous())
        return [p3, p4, p5]


# Placeholder classes for model loading
class Index(nn.Module):
    def __init__(self, i): 
        super().__init__()
        self.i = i
    def forward(self, x): 
        return x[self.i]


class Take(nn.Module):
    def __init__(self, indices): 
        super().__init__()
        self.indices = indices
    def forward(self, x): 
        return [x[i] for i in self.indices]


# =====================
# Inference Helpers
# =====================

NUM_CLASSES = 2
CLASS_NAMES = ["ACL Tear", "Meniscus Tear"]
IMG_SIZE = 320
GROUP_IOU = 0.45
NMS_IOU = 0.5
HIGH_PRECISION_CONF_THR = 0.2
STACK_STAT_FEATURES = 14
STACK_CLASS_FEATURES = NUM_CLASSES
STACK_EXTRA_FEATURES = STACK_STAT_FEATURES + STACK_CLASS_FEATURES


def iou_xyxy(box1: Tuple[float, float, float, float], 
             box2: Tuple[float, float, float, float]) -> float:
    """Calculate IoU between two boxes in xyxy format"""
    x1_min, y1_min, x1_max, y1_max = box1
    x2_min, y2_min, x2_max, y2_max = box2
    
    inter_xmin = max(x1_min, x2_min)
    inter_ymin = max(y1_min, y2_min)
    inter_xmax = min(x1_max, x2_max)
    inter_ymax = min(y1_max, y2_max)
    
    inter_w = max(0.0, inter_xmax - inter_xmin)
    inter_h = max(0.0, inter_ymax - inter_ymin)
    inter_area = inter_w * inter_h
    
    area1 = max(0.0, x1_max - x1_min) * max(0.0, y1_max - y1_min)
    area2 = max(0.0, x2_max - x2_min) * max(0.0, y2_max - y2_min)
    union_area = area1 + area2 - inter_area
    
    if union_area <= 0.0:
        return 0.0
    return inter_area / union_area


def predict_boxes(model, image_path: str, conf: float = 0.001, iou: float = 0.5) -> List[Tuple[int, float, Tuple[float, float, float, float]]]:
    """Run YOLO inference on a single image"""
    device = 0 if torch.cuda.is_available() else "cpu"
    results = model.predict(source=image_path, imgsz=IMG_SIZE, conf=conf, iou=iou,
                           device=device, verbose=False)
    
    preds = []
    for r in results:
        try:
            boxes = r.boxes.xyxy.cpu().numpy()
            confs = r.boxes.conf.cpu().numpy()
            clses = r.boxes.cls.cpu().numpy().astype(int)
            
            for (x1, y1, x2, y2), cf, cl in zip(boxes, confs, clses):
                preds.append((int(cl), float(cf), (float(x1), float(y1), float(x2), float(y2))))
        except Exception:
            pass
    
    return preds


def group_boxes_across_models(per_model: List[List[Tuple[int, float, Tuple[float, float, float, float]]]], 
                              num_models: int) -> List[Dict]:
    """Group predictions from multiple models by IoU clustering"""
    groups = []
    
    # Flatten all predictions with model index
    flat = []
    for m_idx, preds in enumerate(per_model):
        for (cl, cf, b) in preds:
            flat.append((m_idx, cl, cf, b))
    
    if not flat:
        return groups
    
    # Per-class greedy grouping
    for cl in sorted(set([f[1] for f in flat])):
        items = [(m, cf, b) for (m, ccl, cf, b) in flat if ccl == cl]
        used = [False] * len(items)
        
        for i, (m_i, cf_i, b_i) in enumerate(items):
            if used[i]:
                continue
            
            group = [(m_i, cf_i, b_i)]
            used[i] = True
            
            # Grow group by IoU
            for j, (m_j, cf_j, b_j) in enumerate(items):
                if used[j]:
                    continue
                if iou_xyxy(b_i, b_j) > GROUP_IOU:
                    used[j] = True
                    group.append((m_j, cf_j, b_j))
            
            # Aggregate box coordinates
            xs = [g[2][0] for g in group]
            ys = [g[2][1] for g in group]
            xe = [g[2][2] for g in group]
            ye = [g[2][3] for g in group]
            avg_box = (float(np.mean(xs)), float(np.mean(ys)), 
                      float(np.mean(xe)), float(np.mean(ye)))
            
            # Build feature vector
            feat = [0.0] * num_models
            for (m, cf, bx_member) in group:
                cf = float(cf)
                feat[m] = max(feat[m], cf)
            
            # Statistical features
            non_zero = [c for c in feat if c > 0.0]
            if not non_zero:
                non_zero = [0.0]
            
            model_count = float(len(non_zero) if non_zero[0] > 0 else 0)
            sum_conf = float(sum(non_zero))
            mean_conf = float(sum_conf / len(non_zero))
            max_conf = float(max(non_zero))
            min_conf = float(min(non_zero))
            std_conf = float(np.std(non_zero)) if len(non_zero) > 1 else 0.0
            median_conf = float(np.median(non_zero))
            
            top_sorted = sorted(non_zero, reverse=True)
            top1 = top_sorted[0]
            top2 = top_sorted[1] if len(top_sorted) > 1 else 0.0
            conf_gap = float(top1 - top2)
            
            max_pair_iou = 0.0
            if len(group) > 1:
                pair_ious = [iou_xyxy(a[2], b[2]) for a, b in combinations(group, 2)]
                if pair_ious:
                    max_pair_iou = float(max(pair_ious))
            
            # Box geometry features
            bx1, by1, bx2, by2 = avg_box
            width = max(0.0, bx2 - bx1)
            height = max(0.0, by2 - by1)
            area = float(width * height)
            diag = float(math.hypot(width, height))
            aspect = float(width / height) if height > 1e-6 else 0.0
            
            # Class one-hot encoding
            class_one_hot = [1.0 if cl == idx else 0.0 for idx in range(NUM_CLASSES)]
            
            agg_feats = [
                model_count, sum_conf, mean_conf, max_conf, min_conf, 
                std_conf, median_conf, conf_gap, max_pair_iou, 
                area, width, height, diag, aspect
            ] + class_one_hot
            
            feat_with_extra = feat + agg_feats
            groups.append({"cls": cl, "members": group, "box": avg_box, "feat": feat_with_extra})
    
    return groups


def apply_meta_on_groups(groups: List[Dict], meta_model) -> List[Dict]:
    """Apply meta-learner to fuse predictions"""
    if not groups:
        return []
    
    X = np.array([g["feat"] for g in groups], dtype=np.float32)
    
    # Predict probability of positive class
    if hasattr(meta_model, "predict_proba"):
        ps = meta_model.predict_proba(X)[:, 1]
    else:
        ps = meta_model.decision_function(X)
    
    preds = []
    for g, p in zip(groups, ps):
        preds.append({
            "cls": int(g["cls"]),
            "class_name": CLASS_NAMES[int(g["cls"])],
            "box": g["box"],
            "conf": float(p)
        })
    
    return preds


def nms_by_class(preds: List[Dict], iou_thr: float = 0.5) -> List[Dict]:
    """Apply Non-Maximum Suppression per class"""
    final = []
    
    for cl in range(NUM_CLASSES):
        cls_preds = [p for p in preds if p["cls"] == cl]
        if not cls_preds:
            continue
        
        # Sort by confidence descending
        cls_preds.sort(key=lambda x: x["conf"], reverse=True)
        
        keep = []
        while cls_preds:
            best = cls_preds.pop(0)
            keep.append(best)
            
            # Remove overlapping boxes
            cls_preds = [
                p for p in cls_preds 
                if iou_xyxy(best["box"], p["box"]) <= iou_thr
            ]
        
        final.extend(keep)
    
    return final


def load_models_from_storage(endpoint: str, project: str, api_key: str, 
                             models_bucket: str, model_files: Dict[str, str],
                             temp_dir: str) -> List[Any]:
    """Download and load YOLO models from Appwrite Storage"""
    from ultralytics import YOLO
    
    # Register custom classes for torch.load
    import sys
    current_module = sys.modules[__name__]
    for cls_name in ['XceptionFPN', 'ResNeXtFPN', 'DenseNetFPN', 'EfficientNetFPN', 
                     'Index', 'Take', '_FPN', '_ConvBNAct', '_ensure_no_inplace']:
        setattr(current_module, cls_name, globals()[cls_name])
    
    models = []
    
    for model_name, file_id in model_files.items():
        # Download model file
        model_bytes = appwrite_get_file(endpoint, project, api_key, models_bucket, file_id)
        
        # Save to temporary file
        model_path = Path(temp_dir) / f"{model_name}.pt"
        with open(model_path, 'wb') as f:
            f.write(model_bytes)
        
        # Load YOLO model
        model = YOLO(str(model_path))
        models.append(model)
    
    return models


def load_meta_model_from_storage(endpoint: str, project: str, api_key: str,
                                 models_bucket: str, meta_file_id: str,
                                 temp_dir: str) -> Any:
    """Download and load meta-learner from Appwrite Storage"""
    # Download meta model
    meta_bytes = appwrite_get_file(endpoint, project, api_key, models_bucket, meta_file_id)
    
    # Save to temporary file
    meta_path = Path(temp_dir) / "meta_stack.pkl"
    with open(meta_path, 'wb') as f:
        f.write(meta_bytes)
    
    # Load pickle
    with open(meta_path, 'rb') as f:
        meta_model = pickle.load(f)
    
    return meta_model


def main_placeholder(context):
    """
    Placeholder function when PyTorch is not available
    Returns mock predictions for testing deployment
    """
    try:
        inp = json.loads(context.req.body) if context.req.body else {}
    except json.JSONDecodeError:
        return context.res.json({
            'success': False,
            'message': 'Invalid JSON in request body'
        }, 400)
    
    png_file_id = inp.get('pngFileId')
    study_id = inp.get('studyId')
    
    if not png_file_id:
        return context.res.json({
            'success': False,
            'message': 'Missing pngFileId parameter'
        }, 400)
    
    # Return placeholder predictions
    output_json = {
        "studyId": study_id,
        "pngFileId": png_file_id,
        "imageSize": 1024,
        "predictions": [
            {
                "class": 0,
                "class_name": "ACL Tear",
                "conf": 0.85,
                "box": [100, 150, 300, 400]
            }
        ],
        "metadata": {
            "numModels": 4,
            "confidenceThreshold": 0.7,
            "nmsIou": 0.45,
            "classes": ["ACL Tear", "MCL Tear", "Meniscus Tear", "PCL Tear"],
            "mode": "placeholder - PyTorch not available"
        }
    }
    
    return context.res.json({
        'success': True,
        'message': 'Placeholder mode: PyTorch models not available in this environment',
        'outputFileId': f"{png_file_id}_predictions",
        'numPredictions': 1,
        'predictions': output_json["predictions"],
        'mode': 'placeholder'
    })


def main(context):
    """
    Main function for Appwrite Functions (context-based API)
    
    context.req.body - Request body as string (JSON payload)
    context.req.headers - Request headers
    context.res.json(data, status=200) - Return JSON response
    """
    # Use placeholder mode if PyTorch is not available
    if not PYTORCH_AVAILABLE:
        context.log('PyTorch not available - using placeholder mode')
        return main_placeholder(context)
    
    try:
        # Parse input from context
        inp = json.loads(context.req.body) if context.req.body else {}
    except json.JSONDecodeError:
        return context.res.json({
            'success': False,
            'message': 'Invalid JSON in request body'
        }, 400)
    
    # Configuration
    endpoint = inp.get('endpoint') or os.environ.get('APPWRITE_ENDPOINT') or 'https://cloud.appwrite.io'
    project = inp.get('projectId') or os.environ.get('APPWRITE_PROJECT_ID')
    api_key = inp.get('apiKey') or os.environ.get('APPWRITE_API_KEY')
    
    # Storage buckets
    png_bucket = inp.get('pngBucketId') or os.environ.get('PNG_BUCKET_ID')
    models_bucket = inp.get('modelsBucketId') or os.environ.get('MODELS_BUCKET_ID')
    output_bucket = inp.get('outputBucketId') or os.environ.get('OUTPUT_BUCKET_ID')
    
    # Input PNG file
    png_file_id = inp.get('pngFileId')
    study_id = inp.get('studyId')  # For naming output file
    
    # Model file IDs (these should be set as environment variables or passed in)
    model_files = {
        'xception': inp.get('xceptionModelId') or os.environ.get('XCEPTION_MODEL_ID'),
        'resnext': inp.get('resnextModelId') or os.environ.get('RESNEXT_MODEL_ID'),
        'densenet': inp.get('densenetModelId') or os.environ.get('DENSENET_MODEL_ID'),
        'efficientnet': inp.get('efficientnetModelId') or os.environ.get('EFFICIENTNET_MODEL_ID'),
    }
    meta_model_id = inp.get('metaModelId') or os.environ.get('META_MODEL_ID')
    
    # Validate inputs
    if not all([project, api_key, png_bucket, models_bucket, output_bucket, png_file_id]):
        return context.res.json({
            'success': False,
            'message': 'Missing required parameters (projectId, apiKey, buckets, pngFileId)',
        }, 400)
    
    if not all(model_files.values()) or not meta_model_id:
        return context.res.json({
            'success': False,
            'message': 'Missing model file IDs. Please configure model storage IDs.',
        }, 400)
    
    try:
        # Create temporary directory
        temp_dir = tempfile.mkdtemp()
        
        # Download PNG image
        png_bytes = appwrite_get_file(endpoint.rstrip('/'), project, api_key, png_bucket, png_file_id)
        png_path = Path(temp_dir) / f"{png_file_id}.png"
        with open(png_path, 'wb') as f:
            f.write(png_bytes)
        
        # Load models
        models = load_models_from_storage(endpoint.rstrip('/'), project, api_key, 
                                         models_bucket, model_files, temp_dir)
        
        # Load meta-learner
        meta_model = load_meta_model_from_storage(endpoint.rstrip('/'), project, api_key,
                                                  models_bucket, meta_model_id, temp_dir)
        
        # Run inference with each base model
        per_model_preds = []
        for model in models:
            preds = predict_boxes(model, str(png_path), conf=0.001, iou=0.5)
            per_model_preds.append(preds)
        
        # Group predictions
        groups = group_boxes_across_models(per_model_preds, len(models))
        
        # Apply meta-learner
        fused_preds = apply_meta_on_groups(groups, meta_model)
        
        # Filter by confidence threshold
        filtered_preds = [p for p in fused_preds if p["conf"] >= HIGH_PRECISION_CONF_THR]
        
        # Apply NMS
        final_preds = nms_by_class(filtered_preds, iou_thr=NMS_IOU)
        
        # Prepare output JSON
        output_json = {
            "studyId": study_id,
            "pngFileId": png_file_id,
            "imageSize": IMG_SIZE,
            "predictions": final_preds,
            "metadata": {
                "numModels": len(models),
                "confidenceThreshold": HIGH_PRECISION_CONF_THR,
                "nmsIou": NMS_IOU,
                "classes": CLASS_NAMES
            }
        }
        
        # Upload result to output bucket with predictable file ID
        output_file_id = f"{png_file_id}_predictions"
        output_filename = f"{png_file_id}_predictions.json"
        
        upload_resp = appwrite_upload_json(
            endpoint.rstrip('/'), project, api_key, output_bucket,
            output_json, output_filename, output_file_id
        )
        
        # Clean up
        import shutil
        shutil.rmtree(temp_dir, ignore_errors=True)
        
        return context.res.json({
            'success': True,
            'message': 'Model inference completed successfully',
            'outputFileId': upload_resp.get('$id'),
            'numPredictions': len(final_preds),
            'predictions': final_preds
        })
        
    except Exception as e:
        tb = traceback.format_exc()
        return context.res.json({
            'success': False,
            'message': str(e),
            'trace': tb
        }, 500)
