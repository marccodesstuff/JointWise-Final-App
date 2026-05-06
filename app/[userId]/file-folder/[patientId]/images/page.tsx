'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { databaseService, Study } from '../../../../../lib/appwrite/database';
import { storageService } from '../../../../../lib/appwrite/storage';
import { AlertCircle } from 'lucide-react';

interface Props {
  params: Promise<{ userId: string; patientId: string }>;
}

export default function Images({ params }: Props) {
  const { userId, patientId } = React.use(params);
  const router = useRouter();
  const [studies, setStudies] = useState<Study[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [fileInfo, setFileInfo] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await databaseService.listStudies(50, 0, patientId);
        const docs = res.documents || [];
        setStudies(docs as Study[]);

        // Build thumbnails map - check each file's NAME (not ID) for .png extension
        const map: Record<string, string> = {};
        const info: Record<string, any> = {};
        
        await Promise.all(
          docs.map(async (s: any) => {
            if (!s.fileIds || s.fileIds.length === 0) return;
            
            const studyKey = s.$id;
            
            // Check each file in the study to find PNG files
            for (const fileId of s.fileIds) {
              try {
                const file = await storageService.tryGetFile(fileId);
                if (!file) {
                  // If missing, check predictable companion directly (common case for DICOM)
                  const companionPngId = `${fileId}_png`;
                  const companion = await storageService.tryGetFile(companionPngId);
                  if (companion && (companion.name?.toLowerCase().endsWith('.png') || companion.mimeType === 'image/png')) {
                    info[studyKey] = companion;
                    const thumbnailUrl = `/api/thumbnail?fileId=${encodeURIComponent(companionPngId)}&width=300&height=200`;
                    map[studyKey] = thumbnailUrl;
                    console.log('✓ Found companion PNG by predictable ID for study:', studyKey, 'id:', companionPngId);
                    break;
                  }
                  continue;
                }
                
                // Check if it's a PNG file by checking the FILENAME (not file ID)
                const isPng = file.name?.toLowerCase().endsWith('.png') || file.mimeType === 'image/png';
                
                if (isPng) {
                  // Found a PNG file!
                  console.log('Found PNG file:', fileId, 'name:', file.name, 'in study:', s.studyId);
                  info[studyKey] = file;
                  
                  // Use the API endpoint directly as the image source
                  // The API will proxy the image with proper authentication
                  const thumbnailUrl = `/api/thumbnail?fileId=${encodeURIComponent(fileId)}&width=300&height=200`;
                  map[studyKey] = thumbnailUrl;
                  console.log('✓ Thumbnail URL set for study:', studyKey);
                  
                  break; // Use first PNG found
                }

                // Fallback: if not PNG, check for predictable companion PNG ID ("<dicomId>_png")
                // This covers cases where the DB wasn't updated yet but the PNG exists in Storage.
                try {
                  const companionPngId = `${fileId}_png`;
                  const companion = await storageService.tryGetFile(companionPngId);
                  if (companion && (companion.name?.toLowerCase().endsWith('.png') || companion.mimeType === 'image/png')) {
                    info[studyKey] = companion;
                    const thumbnailUrl = `/api/thumbnail?fileId=${encodeURIComponent(companionPngId)}&width=300&height=200`;
                    map[studyKey] = thumbnailUrl;
                    console.log('✓ Found companion PNG by predictable ID for study:', studyKey, 'id:', companionPngId);
                    break;
                  }
                } catch {}
              } catch (err) {
                console.warn('Failed to check file', fileId);
              }
            }
          })
        );

        setThumbnails(map);
        setFileInfo(info);
      } catch (err: any) {
        console.error('Failed to load studies for patient', err);
        setError('Failed to load images.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [patientId]);

  if (loading) return (
    <div className="p-6">
      <p>Loading images...</p>
    </div>
  );

  if (error) return (
    <div className="p-6">
      <p className="text-destructive">{error}</p>
      <button onClick={() => router.refresh()} className="text-primary">Retry</button>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Patient Images</h1>
        <p className="text-muted-foreground">Patient ID: {patientId}</p>
      </div>

      {/* Info about DICOM files */}
      {studies.some((s) => {
        const hasPng = s.fileIds?.some((id: string) => {
          // We'll check mime type in the display logic
          return false; // Will be determined after loading
        });
        return s.fileIds && s.fileIds.length > 0 && !thumbnails[s.$id];
      }) && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
            <div>
              <h3 className="font-semibold text-yellow-900 dark:text-yellow-100">Images Need Conversion</h3>
              <p className="text-sm text-yellow-800 dark:text-yellow-200 mt-1">
                Some studies contain DICOM files that haven't been converted to viewable images yet. 
                The conversion function should process these automatically.
              </p>
            </div>
          </div>
        </div>
      )}

      {studies.length === 0 ? (
        <div className="bg-card p-8 rounded-lg border border-border text-center">
          <p className="text-muted-foreground">No images found for this patient.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {studies.map((s) => {
            const studyKey = s.$id;
            const thumb = thumbnails[studyKey];
            const file = fileInfo[studyKey];
            
            // Check if we have a thumbnail (means PNG was found)
            const hasPngImage = !!thumb;
            
            return (
              <div 
                key={s.$id} 
                className="bg-card p-2 rounded border border-border hover:shadow-lg transition-shadow" 
                onClick={() => {
                  // If we have a PNG/image thumbnail, navigate to DICOM Viewer for this study
                  if (thumb) {
                    try {
                      // Stash selected study info in sessionStorage so DICOM Viewer can load that study first
                      sessionStorage.setItem('selectedStudyId', s.$id);
                    } catch (e) {}
                    // Also pass explicit studyId in query so the viewer prioritizes it
                    router.push(`/${userId}/dicom-viewer/${patientId}?studyId=${encodeURIComponent(s.$id)}`);
                  }
                }}
              >
                <div className="w-full h-40 bg-muted/50 flex items-center justify-center overflow-hidden rounded relative">
                  {thumb ? (
                    <img 
                      src={thumb} 
                      alt={s.description || s.studyId} 
                      className="object-cover w-full h-full cursor-pointer" 
                    />
                  ) : (
                    <div className="text-center p-4">
                      <AlertCircle className="w-8 h-8 text-yellow-500 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground font-semibold">Image Missing</p>
                      <p className="text-xs text-muted-foreground mt-1">No PNG conversion</p>
                    </div>
                  )}
                </div>
                <div className="mt-2">
                  <p className="font-medium text-foreground">{s.studyType || 'Study'}</p>
                  <p className="text-sm text-muted-foreground">{s.description || ''}</p>
                  {file && (
                    <p className="text-xs text-muted-foreground mt-1">
                      {file.name} ({Math.round(file.sizeOriginal / 1024)} KB)
                    </p>
                  )}
                  {!hasPngImage && (
                    <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-1 font-medium">
                      ⚠️ Conversion needed
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview modal */}
      {previewUrl && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center" onClick={() => setPreviewUrl(null)}>
          <div className="bg-background p-4 rounded max-w-4xl max-h-[80vh] overflow-auto">
            <img src={previewUrl} alt="Preview" className="max-w-full max-h-[70vh]" />
          </div>
        </div>
      )}
    </div>
  );
}