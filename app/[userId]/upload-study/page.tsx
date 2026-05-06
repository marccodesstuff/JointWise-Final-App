'use client';

import React, { useState, use, useEffect } from "react";
import { Upload, Cloud, FileText, Check, ChevronLeft, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../context/AuthContext";
import { databaseService, Patient, Study } from "../../../lib/appwrite/database";
import { storageService } from "../../../lib/appwrite/storage";

interface UploadStudyProps {
  params: Promise<{ userId: string }>;
}

export default function UploadStudy({ params }: UploadStudyProps) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  
  // Patient and Study Info
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [studyDescription, setStudyDescription] = useState("");
  const [bodyPart, setBodyPart] = useState("");
  const [modality, setModality] = useState("");
  const [requestingPhysician, setRequestingPhysician] = useState("");
  const [priority, setPriority] = useState<'low' | 'normal' | 'high' | 'urgent'>('normal');
  
  // File Upload
  const [isDragOver, setIsDragOver] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ [key: string]: number }>({});
  const [error, setError] = useState<string | null>(null);

  // Load patients for selection
  useEffect(() => {
    const loadPatients = async () => {
      if (!user || !isAuthenticated) return;
      
      try {
        const response = await databaseService.listPatients(100);
        setPatients(response.documents);
        if (!response || !response.documents || response.documents.length === 0) {
          setError(null); // no network error, just empty collection
        }
      } catch (err) {
        console.error('Error loading patients:', err);
        setError('Failed to load patients');
      }
    };
    
    loadPatients();
  }, [user, isAuthenticated]);

  const handleBack = () => {
    router.back();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const files = Array.from(e.dataTransfer.files);
    handleFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      handleFiles(files);
    }
  };

  const handleFiles = async (files: File[]) => {
    const validFiles = files.filter(
      (file) =>
        file.type.startsWith("image/") ||
        file.name.toLowerCase().endsWith(".dcm") ||
        file.name.toLowerCase().endsWith(".dicom") ||
        [
          "application/zip",
          "application/x-rar-compressed",
          "application/x-7z-compressed",
        ].includes(file.type),
    );

    // Validate DICOM files
    const processedFiles: File[] = [];
    for (const file of validFiles) {
      if (file.name.toLowerCase().endsWith('.dcm') || file.name.toLowerCase().endsWith('.dicom')) {
        const isDICOM = await storageService.validateDICOMFile(file);
        if (isDICOM) {
          processedFiles.push(file);
        } else {
          console.warn(`Invalid DICOM file: ${file.name}`);
        }
      } else {
        processedFiles.push(file);
      }
    }

    setUploadedFiles(prev => [...prev, ...processedFiles]);
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (!selectedPatientId || uploadedFiles.length === 0) {
      alert("Please select a patient and upload files.");
      return;
    }

    if (!user) {
      alert("Please log in to upload studies.");
      return;
    }

    setIsUploading(true);
    setError(null);
    
    try {
      // Create a study document first with empty fileIds so we have a studyId
      const mapStudyType = (mod: string) => {
        if (!mod) return 'OTHER';
        const up = mod.toUpperCase();
        const allowed = ['X-RAY','CT','MRI','ULTRASOUND','MAMMOGRAPHY','PET','NUCLEAR'];
        return allowed.includes(up) ? up : 'OTHER';
      };

      const initialStudy: Omit<Study, keyof import('appwrite').Models.Document> = {
        studyId: `STD-${Date.now()}`,
        patientId: selectedPatientId,
        studyType: mapStudyType(modality || studyDescription || ''),
        studyDate: new Date().toISOString(),
        description: studyDescription || '',
        bodyPart: bodyPart || '',
        fileIds: [],
        status: 'in-progress'
      };

      const createdStudy = await databaseService.createStudy(initialStudy);

      // Upload files to server endpoint and include studyId in metadata so conversion function can update the study
      const form = new FormData();
      uploadedFiles.forEach((file) => form.append('files', file));
      form.append('metadata', JSON.stringify({ patientId: selectedPatientId, modality, bodyPart, uploadedBy: user.$id, studyId: createdStudy.$id }));

      const uploadRes = await fetch('/api/upload', { method: 'POST', body: form });
      if (!uploadRes.ok) {
        const err = await uploadRes.json().catch(() => ({}));
        throw new Error(err?.error || `Upload failed with status ${uploadRes.status}`);
      }
      const uploadResult = await uploadRes.json();
      const uploadedStorageFiles: any[] = uploadResult.files || [];

      // Update study with the initial uploaded file IDs (DICOMs or images)
      try {
        const fileIds = uploadedStorageFiles.map(f => f.$id).filter(Boolean);
        await databaseService.updateStudy(createdStudy.$id, {
          fileIds,
          status: 'completed'
        });
      } catch (upErr) {
        console.warn('Failed to update study with uploaded file IDs:', upErr);
      }

      // Navigate to the study viewer or back to patient records
      router.push(`/${resolvedParams.userId}/file-folder/${selectedPatientId}`);
    } catch (error) {
      console.error("Upload failed:", error);
      setError("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
      setUploadProgress({});
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button
          onClick={handleBack}
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Upload Study</h1>
          <p className="text-muted-foreground">Upload medical images and DICOM files</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Patient Information */}
        <div className="bg-card rounded-lg border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Study Information</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Select Patient *
              </label>
              <select
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Select a patient</option>
                {patients.map((patient) => (
                  <option key={patient.$id} value={patient.$id}>
                    {patient.name}
                  </option>
                ))}
              </select>
              {patients.length === 0 && (
                <p className="text-sm text-muted-foreground mt-1">
                  No patients found. Please add a patient first.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Study Description
              </label>
              <input
                type="text"
                value={studyDescription}
                onChange={(e) => setStudyDescription(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter study description"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Body Part
              </label>
              <select
                value={bodyPart}
                onChange={(e) => setBodyPart(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Select body part</option>
                <option value="knee">Knee</option>
                <option value="shoulder">Shoulder</option>
                <option value="hip">Hip</option>
                <option value="ankle">Ankle</option>
                <option value="wrist">Wrist</option>
                <option value="spine">Spine</option>
                <option value="chest">Chest</option>
                <option value="abdomen">Abdomen</option>
                <option value="head">Head</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Modality
              </label>
              <select
                value={modality}
                onChange={(e) => setModality(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="">Select modality</option>
                <option value="X-Ray">X-Ray</option>
                <option value="MRI">MRI</option>
                <option value="CT">CT Scan</option>
                <option value="Ultrasound">Ultrasound</option>
                <option value="Nuclear Medicine">Nuclear Medicine</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as any)}
                className="w-full bg-background border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Requesting Physician
              </label>
              <input
                type="text"
                value={requestingPhysician}
                onChange={(e) => setRequestingPhysician(e.target.value)}
                className="w-full bg-background border border-border rounded-lg px-4 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="Enter requesting physician name"
              />
            </div>
          </div>
        </div>

        {/* File Upload */}
        <div className="bg-card rounded-lg border border-border p-6">
          <h2 className="text-lg font-semibold text-foreground mb-4">Upload Files</h2>
          
          {/* Drop Zone */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              isDragOver
                ? "border-primary bg-primary/10"
                : "border-border hover:border-primary/50"
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <Cloud className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-foreground font-medium mb-2">
              Drag and drop files here
            </p>
            <p className="text-sm text-muted-foreground mb-4">
              or click to browse files
            </p>
            <input
              type="file"
              multiple
              accept=".dcm,.dicom,image/*,.zip,.rar,.7z"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="inline-flex items-center space-x-2 bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Choose Files</span>
            </label>
            <p className="text-xs text-muted-foreground mt-2">
              Supported: DICOM (.dcm), Images, ZIP archives
            </p>
          </div>

          {/* Uploaded Files List */}
          {uploadedFiles.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-foreground mb-3">
                Uploaded Files ({uploadedFiles.length})
              </h3>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {uploadedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between bg-muted/50 rounded-lg p-3"
                  >
                    <div className="flex items-center space-x-3">
                      <FileText className="w-4 h-4 text-primary" />
                      <div>
                        <p className="text-sm font-medium text-foreground truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeFile(index)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Upload Progress */}
      {Object.keys(uploadProgress).length > 0 && (
        <div className="bg-card rounded-lg border border-border p-4">
          <h3 className="text-sm font-medium text-foreground mb-3">Upload Progress</h3>
          <div className="space-y-2">
            {Object.entries(uploadProgress).map(([fileName, progress]) => (
              <div key={fileName} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-foreground truncate">{fileName}</span>
                  <span className="text-muted-foreground">{Math.round(progress)}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload Button */}
      <div className="flex justify-end">
        <button
          onClick={handleUpload}
          disabled={isUploading || !selectedPatientId || uploadedFiles.length === 0}
          className="bg-primary hover:bg-primary/90 disabled:bg-muted disabled:cursor-not-allowed text-primary-foreground px-8 py-3 rounded-lg font-medium transition-colors flex items-center space-x-2"
        >
          {isUploading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>Upload Study</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}