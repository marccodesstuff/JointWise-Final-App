'use client';

import React, { useState, useEffect, use, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Info,
  X,
  Edit,
  Save,
  Settings,
  Filter,
  ArrowUpDown,
  FileText,
} from "lucide-react";
import { databaseService } from "../../../../lib/appwrite/database";
import { storageService } from "../../../../lib/appwrite/storage";

interface DICOMViewerProps {
  params: Promise<{ userId: string; patientId: string }>;
}

export default function DICOMViewer({ params }: DICOMViewerProps) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  // ...existing code...
  const [studyData, setStudyData] = useState<any>(null);
  const [currentSlice, setCurrentSlice] = useState(1);
  const [initialSliceSet, setInitialSliceSet] = useState(false);
  const [totalSlices, setTotalSlices] = useState(7);
  const [showMetadata, setShowMetadata] = useState(false);
  const [currentPatient, setCurrentPatient] = useState<any>(null);
  const [metadata, setMetadata] = useState<any>(null);
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [editMetadataForm, setEditMetadataForm] = useState({
    description: "",
    remarks: "",
    status: "Pending",
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [isEditingStatus, setIsEditingStatus] = useState(false);
  const [tempStatus, setTempStatus] = useState("");
  const [showStatusWarning, setShowStatusWarning] = useState(false);
  const [showNavigationWarning, setShowNavigationWarning] = useState(false);
  const [showFilterPopup, setShowFilterPopup] = useState(false);
  const [scrollContainer, setScrollContainer] = useState<HTMLDivElement | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  // ...existing code...
  const [selectedStudyId, setSelectedStudyId] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState<boolean>(true);
  const [imageError, setImageError] = useState<string | null>(null);
  // Preloading state for images
  const [preloading, setPreloading] = useState<boolean>(false);
  const [preloadLoaded, setPreloadLoaded] = useState<number>(0);
  const [preloadTotal, setPreloadTotal] = useState<number>(0);
  // Track which image fileIds have triggered inference to avoid duplicates
  const triggeredInferenceRef = useRef<Set<string>>(new Set());

  async function triggerInferenceForImage(fileId: string, studyId: string, patientId?: string) {
    try {
      if (triggeredInferenceRef.current.has(fileId)) return;
      triggeredInferenceRef.current.add(fileId);
      await fetch('/api/inference/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileId, studyId, patientId }),
      });
    } catch (e) {
      // silent fail; we don't block viewer
    }
  }

  useEffect(() => {
    // Check for specific slice selection from sessionStorage
    const selectedSlice = sessionStorage.getItem("selectedSlice");

    // Set initial slice based on selection or default to 1
    if (!initialSliceSet) {
      if (selectedSlice && !isNaN(parseInt(selectedSlice))) {
        setCurrentSlice(parseInt(selectedSlice));
        // Clear the selected slice after using it
        sessionStorage.removeItem("selectedSlice");
      } else {
        setCurrentSlice(1);
      }
      setInitialSliceSet(true);
    }

    // Get uploaded study data from sessionStorage
    const uploadedStudy = sessionStorage.getItem("uploadedStudy");
    if (uploadedStudy) {
      const study = JSON.parse(uploadedStudy);
      setStudyData(study);

      // Determine slice count from study data
      if (study.files && study.files.length > 0) {
        // For DICOM files, estimate slices based on file count or size
        const dicomFiles = study.files.filter(
          (f: any) =>
            f.name.toLowerCase().includes(".dcm") ||
            f.name.toLowerCase().includes("dicom") ||
            f.name.toLowerCase().includes("mri"),
        );

        if (dicomFiles.length > 0) {
          // Simulate realistic slice counts (5-25 slices typical for knee MRI)
          const totalSize = study.files.reduce(
            (sum: number, f: any) => sum + f.size,
            0,
          );
          const estimatedSlices = Math.max(
            5,
            Math.min(25, Math.round(totalSize / (1024 * 1024 * 2))),
          );
          setTotalSlices(estimatedSlices);
        }
      }
    }

    // Get current patient context
    const patientContext = sessionStorage.getItem("currentPatient");
    if (patientContext) {
      const patient = JSON.parse(patientContext);
      setCurrentPatient(patient);

      // Load metadata for this patient
      const metadataKey = `metadata_${patient.id || resolvedParams.patientId}`;
      const savedMetadata = localStorage.getItem(metadataKey);
      if (savedMetadata) {
        const meta = JSON.parse(savedMetadata);
        setMetadata(meta);

        // Check if metadata has slice information
        if (meta.technicalParams && meta.technicalParams.numberOfSlices) {
          setTotalSlices(parseInt(meta.technicalParams.numberOfSlices));
        }
      }
    }
  }, [resolvedParams.patientId, initialSliceSet]);

  // Load images (PNGs or other images) for the latest study of this patient
  useEffect(() => {
    let cancelled = false;
    const loadImages = async () => {
      try {
        setImageLoading(true);
        setImageError(null);

        // Get studies for patient
        const res = await databaseService.listStudies(50, 0, resolvedParams.patientId);
        let studies = res?.documents || [];

        // If a study was explicitly selected, prioritize it.
        // Priority: URL query (?studyId=...) > sessionStorage('selectedStudyId')
        let preferredStudyId: string | null = null;
        const queryStudyId = searchParams.get('studyId');
        if (queryStudyId) {
          preferredStudyId = queryStudyId;
        } else {
          try {
            preferredStudyId = sessionStorage.getItem('selectedStudyId');
          } catch (e) { }
        }

        if (preferredStudyId) {
          const idx = studies.findIndex((s: any) => s.$id === preferredStudyId);
          if (idx > 0) {
            const [chosen] = studies.splice(idx, 1);
            studies = [chosen, ...studies];
          } else if (idx === -1) {
            // Fallback: fetch the specific study directly if it's not in the first page
            try {
              const direct = await databaseService.getStudy(preferredStudyId);
              if (direct) {
                // Put it at the front
                studies = [direct as any, ...studies];
              }
            } catch {}
          }
          setSelectedStudyId(preferredStudyId);
          // Clear so subsequent navigations default to latest (safe no-op if using query)
          try { sessionStorage.removeItem('selectedStudyId'); } catch (e) { }
        }
        if (studies.length === 0) {
          if (!cancelled) {
            setImageUrls([]);
            setSelectedStudyId(null);
            setImageUrl(null);
            setImageError("No studies found for this patient.");
            setTotalSlices(1);
            setCurrentSlice(1);
          }
          return;
        }

        // Pick chosen or latest study (listStudies orders by $createdAt desc)
  const chosen = studies[0];
  const fileIds: string[] = chosen.fileIds || [];
  setSelectedStudyId(chosen.$id);

        // Fetch file metadata and collect image previews
        const files = await Promise.all(
          fileIds.map(async (fileId) => {
            try {
              const file = await storageService.tryGetFile(fileId);
              if (!file) return null;
              return { file, fileId } as const;
            } catch (err) {
              return null;
            }
          })
        );

        let imagesMeta = (files.filter(Boolean) as { file: any; fileId: string }[])
          .filter(({ file }) => {
            const mime = (file as any).mimeType as string | undefined;
            const name = (file as any).name as string | undefined;
            return (mime && mime.startsWith("image/")) || (name && name.toLowerCase().endsWith(".png"));
          })
          // Sort by name, then by createdAt for stability
          .sort((a, b) => {
            const an = (a.file as any).name || "";
            const bn = (b.file as any).name || "";
            if (an === bn) {
              const ad = new Date((a.file as any).$createdAt || 0).getTime();
              const bd = new Date((b.file as any).$createdAt || 0).getTime();
              return ad - bd;
            }
            return an.localeCompare(bn);
          });

        // Fire-and-forget model inference per image (by fileId) before mapping to URLs
        for (const { fileId } of imagesMeta) {
          triggerInferenceForImage(fileId, chosen.$id, resolvedParams.patientId);
        }

        let images = imagesMeta.map(({ fileId }) => `/api/thumbnail?fileId=${encodeURIComponent(fileId)}&width=1200&height=1200&quality=90`);

        // Fallback: if no images were detected from fileIds, try predictable PNG companions
        if (images.length === 0 && fileIds.length > 0) {
          try {
            const companionIds = await Promise.all(
              fileIds.map(async (id) => {
                const pngId = `${id}_png`;
                try {
                  const f = await storageService.tryGetFile(pngId);
                  const isPng = !!f && ((f as any).mimeType === 'image/png' || (((f as any).name || '').toLowerCase().endsWith('.png')));
                  return isPng ? pngId : null;
                } catch {
                  return null;
                }
              })
            );
            const valid = companionIds.filter(Boolean) as string[];
            if (valid.length > 0) {
              // Trigger inference for companion PNGs as well
              for (const fileId of valid) {
                triggerInferenceForImage(fileId, chosen.$id, resolvedParams.patientId);
              }
              images = valid
                .sort()
                .map((fileId) => `/api/thumbnail?fileId=${encodeURIComponent(fileId)}&width=1200&height=1200&quality=90`);
            }
          } catch {}
        }

        if (!cancelled) {
          if (images.length > 0) {
            // Preload all images before showing the viewer to avoid latency
            setTotalSlices(images.length);
            setCurrentSlice(1);
            setPreloading(true);
            setPreloadTotal(images.length);
            setPreloadLoaded(0);

            // Preload sequence with progress updates
            await Promise.all(
              images.map((url) =>
                new Promise<void>((resolve) => {
                  const img = new Image();
                  img.onload = () => {
                    if (!cancelled) setPreloadLoaded((n) => n + 1);
                    resolve();
                  };
                  img.onerror = () => {
                    if (!cancelled) setPreloadLoaded((n) => n + 1);
                    resolve();
                  };
                  img.src = url;
                })
              )
            );

            if (!cancelled) {
              setImageUrls(images);
              setImageUrl(images[0]);
            }
          } else {
            setImageUrls([]);
            setImageUrl(null);
            setImageError("No viewable images in the latest study.");
            setTotalSlices(1);
            setCurrentSlice(1);
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          setImageError(err?.message || "Failed to load image");
        }
      } finally {
        if (!cancelled) {
          setPreloading(false);
          setImageLoading(false);
        }
      }
    };

    loadImages();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedParams.patientId]);

  // Keep imageUrl in sync with currentSlice when multiple images are present
  useEffect(() => {
    if (imageUrls.length > 0) {
      const idx = Math.max(0, Math.min(imageUrls.length - 1, currentSlice - 1));
      setImageUrl(imageUrls[idx]);
    }
  }, [currentSlice, imageUrls]);

  // Sync scroll position when slice changes
  useEffect(() => {
    if (scrollContainer && totalSlices > 1) {
      const maxScroll = scrollContainer.scrollHeight - scrollContainer.clientHeight;
      const sliceProgress = (currentSlice - 1) / (totalSlices - 1);
      const scrollPosition = sliceProgress * maxScroll;
      scrollContainer.scrollTop = scrollPosition;
    }
  }, [currentSlice, totalSlices, scrollContainer]);

  const handlePreviousSlice = () => {
    setCurrentSlice((prev) => Math.max(1, prev - 1));
  };

  const handleNextSlice = () => {
    setCurrentSlice((prev) => Math.min(totalSlices, prev + 1));
  };

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.25, 5));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.25, 0.25));
  };

  const handleRotateClockwise = () => {
    setRotation((prev) => (prev + 90) % 360);
  };

  const handleReset = () => {
    setZoomLevel(1);
    setRotation(0);
    setBrightness(100);
    setContrast(100);
  };

  const handleEditMetadata = () => {
    setEditMetadataForm({
      description: metadata?.description || "",
      remarks: metadata?.remarks || "",
      status: metadata?.status || currentPatient?.status || "Pending",
    });
    setIsEditingMetadata(true);
    setHasUnsavedChanges(false);
  };

  const handleSaveMetadata = () => {
    const currentPatientId = currentPatient?.id || resolvedParams.patientId;
    const metadataKey = `metadata_${currentPatientId}`;

    const updatedMetadata = {
      ...metadata,
      description: editMetadataForm.description,
      remarks: editMetadataForm.remarks,
      status: editMetadataForm.status,
      lastModified: new Date().toISOString(),
    };

    localStorage.setItem(metadataKey, JSON.stringify(updatedMetadata));
    setMetadata(updatedMetadata);

    // Also update patient records
    const savedRecords = localStorage.getItem("patientRecords");
    if (savedRecords) {
      const records = JSON.parse(savedRecords);
      const updatedRecords = records.map((record: any) => {
        if (record.id === currentPatientId) {
          return { ...record, status: editMetadataForm.status };
        }
        return record;
      });
      localStorage.setItem("patientRecords", JSON.stringify(updatedRecords));
    }

    setIsEditingMetadata(false);
    setEditMetadataForm({ description: "", remarks: "", status: "Pending" });
    setHasUnsavedChanges(false);
  };

  const handleStatusEdit = () => {
    setTempStatus(metadata?.status || currentPatient?.status || "Pending");
    setIsEditingStatus(true);
    setShowStatusWarning(false);
  };

  const handleStatusSave = () => {
    const currentPatientId = currentPatient?.id || resolvedParams.patientId;
    const metadataKey = `metadata_${currentPatientId}`;

    const updatedMetadata = {
      ...metadata,
      status: tempStatus,
      lastModified: new Date().toISOString(),
    };

    localStorage.setItem(metadataKey, JSON.stringify(updatedMetadata));
    setMetadata(updatedMetadata);
    setIsEditingStatus(false);

    // Also update patient records
    const savedRecords = localStorage.getItem("patientRecords");
    if (savedRecords) {
      const records = JSON.parse(savedRecords);
      const updatedRecords = records.map((record: any) => {
        if (record.id === currentPatientId) {
          return { ...record, status: tempStatus };
        }
        return record;
      });
      localStorage.setItem("patientRecords", JSON.stringify(updatedRecords));
    }
  };

  const handleStatusCancel = () => {
    setIsEditingStatus(false);
    setTempStatus("");
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Global overlay while gathering and preloading images */}
      {(imageLoading || preloading) && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/90 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-full border-4 border-muted-foreground/30 border-t-primary animate-spin" />
            <div className="text-sm text-muted-foreground">
              {imageLoading ? 'Preparing study…' : 'Preloading images…'}
            </div>
            {preloading && (
              <div className="w-64">
                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all"
                    style={{ width: `${preloadTotal ? Math.round((preloadLoaded / preloadTotal) * 100) : 0}%` }}
                  />
                </div>
                <div className="mt-1 text-xs text-muted-foreground text-center">
                  {preloadLoaded}/{preloadTotal} images
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Header */}
      <div className="flex-shrink-0 bg-card border-b border-border p-4 flex items-center justify-between z-40">
        <div className="flex items-center space-x-4">
          <button
            onClick={handleBack}
            className="text-muted-foreground hover:text-foreground cursor-pointer"
            style={{ pointerEvents: "auto", zIndex: 10 }}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-xl font-semibold text-foreground">DICOM Viewer</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowMetadata(!showMetadata)}
            className={`flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors ${showMetadata
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
          >
            <Info className="w-4 h-4" />
            <span className="text-sm font-medium">Metadata</span>
          </button>
          <button
            onClick={() => {
              // link to reports page for this patient/study
              router.push(`/${resolvedParams.userId}/report/${resolvedParams.patientId}`);
            }}
            className="flex items-center space-x-2 px-3 py-2 rounded-lg transition-colors text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <FileText className="w-4 h-4" />
            <span className="text-sm font-medium">Report</span>
          </button>
        </div>
      </div>

      {/* MRI Viewer Content - fills remaining space */}
      <div className="flex-1 overflow-auto p-6 bg-background z-30 relative">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold text-foreground">MRI Viewer</h3>

          {/* Controls moved to header row */}
          <div className="flex items-center space-x-2">
              {/* ...existing controls... */}
            <button
              onClick={handleZoomOut}
              disabled={zoomLevel <= 0.25}
              className="bg-muted hover:bg-muted/80 disabled:bg-muted/50 disabled:cursor-not-allowed text-foreground p-2 rounded transition-colors flex items-center space-x-1"
              title={`Zoom Out (${(zoomLevel * 100).toFixed(0)}%)`}
            >
              <ZoomOut className="w-4 h-4" />
              <span className="text-xs hidden sm:inline">Zoom Out</span>
            </button>
            <button
              onClick={handleZoomIn}
              disabled={zoomLevel >= 5}
              className="bg-muted hover:bg-muted/80 disabled:bg-muted/50 disabled:cursor-not-allowed text-foreground p-2 rounded transition-colors flex items-center space-x-1"
              title={`Zoom In (${(zoomLevel * 100).toFixed(0)}%)`}
            >
              <ZoomIn className="w-4 h-4" />
              <span className="text-xs hidden sm:inline">Zoom In</span>
            </button>
            <button
              onClick={handleReset}
              className="bg-muted hover:bg-muted/80 text-foreground p-2 rounded transition-colors flex items-center space-x-1"
              title="Reset View"
            >
              <RotateCw className="w-4 h-4" />
              <span className="text-xs hidden sm:inline">Reset</span>
            </button>
            <button
              onClick={handleRotateClockwise}
              className="bg-muted hover:bg-muted/80 text-foreground p-2 rounded transition-colors flex items-center space-x-1"
              title={`Rotate (${rotation}°)`}
            >
              <RotateCcw className="w-4 h-4" />
              <span className="text-xs hidden sm:inline">Rotate</span>
            </button>
            <button
              onClick={() => setShowFilterPopup(true)}
              className="bg-muted hover:bg-muted/80 text-foreground p-2 rounded transition-colors flex items-center space-x-1"
              title="ACL/Meniscal Filter"
            >
              <Filter className="w-4 h-4" />
              <span className="text-xs hidden sm:inline">Filter</span>
            </button>
          </div>
        </div>

        {/* Main Content - Full Screen Canvas Layout with Overflow Containment */}
        <div
          className={`relative w-full h-full bg-slate-900 overflow-hidden ${showMetadata ? "pr-80" : ""} transition-all duration-300`}
        >
          {/* Canvas-like DICOM Viewer - Full Screen with Containment */}
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
            <div className="relative flex items-center justify-center" style={{ width: "100%", height: "100%" }}>
              {/* DICOM Image Canvas - Contained */}
              <div
                className="relative flex items-center justify-center"
                style={{
                  width: "min(600px, 70vw)",
                  height: "min(600px, 70vh)",
                  transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                  filter: `brightness(${brightness}%) contrast(${contrast}%)`,
                  transformOrigin: "center",
                  transition: "transform 0.3s ease",
                }}
              >
                {/* Render actual image (first PNG/image found) */}
                  {imageLoading ? (
                    <div className="bg-slate-900/80 rounded-lg flex items-center justify-center border border-slate-700 shadow-2xl w-full h-full">
                      <div className="text-center text-white p-4">
                        <div className="text-sm opacity-80">Loading image…</div>
                      </div>
                    </div>
                  ) : imageUrl ? (
                    <img
                      src={imageUrl || undefined}
                      alt={`Patient ${resolvedParams.patientId} image`}
                      className="w-full h-full object-contain rounded-lg border border-slate-700 shadow-2xl bg-black"
                      onError={() => setImageError("Failed to display image")}
                    />
                  ) : (
                    <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-lg flex items-center justify-center border border-slate-700 shadow-2xl w-full h-full">
                      <div className="text-center text-white p-4">
                        <div className="text-sm opacity-80">{imageError || "No image available"}</div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Invisible Scrollbar for slice navigation */}
                <div
                  ref={setScrollContainer}
                  className="absolute inset-0 overflow-y-scroll opacity-0 hover:opacity-5 z-30"
                  style={{
                    scrollbarWidth: "thin",
                    scrollbarColor: "#3b82f6 transparent",
                  }}
                  onScroll={(e) => {
                    if (totalSlices <= 1) return; // no scrolling needed when only one slice
                    const scrollTop = e.currentTarget.scrollTop;
                    const maxScroll =
                      e.currentTarget.scrollHeight -
                      e.currentTarget.clientHeight;
                    const sliceProgress = maxScroll > 0 ? (scrollTop / maxScroll) : 0;
                    const newSlice =
                      Math.round(sliceProgress * (totalSlices - 1)) + 1;
                    if (newSlice !== currentSlice) {
                      setCurrentSlice(newSlice);
                    }
                  }}
                >
                  {/* Virtual content for scrolling */}
                  <div className="h-[2400px] w-full"></div>
                </div>
              </div>
            </div>

            {/* Slice Number Display - Top Right */}
            <div className="absolute top-4 right-4 z-40">
              <div className="bg-black/70 text-white px-3 py-2 rounded-lg text-sm font-mono shadow-lg">
                Slice {currentSlice}/{totalSlices}
              </div>
            </div>

            {/* Patient Info - Bottom Left */}
            <div className="absolute bottom-4 left-4 z-40">
              <div className="text-sm text-white bg-black/70 backdrop-blur px-3 py-2 rounded-lg shadow-lg">
                <div className="font-medium">
                  {currentPatient?.name ||
                    studyData?.patientName ||
                    `Patient ${resolvedParams.patientId}`}
                </div>
              </div>
            </div>
          </div>        {/* Metadata Panel - Sliding from right */}
          {showMetadata && (
            <div className="fixed right-0 top-0 h-screen w-80 bg-card border-l border-border shadow-xl z-50">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <h3 className="text-lg font-semibold text-foreground">
                  Study Metadata
                </h3>
                <button
                  onClick={() => setShowMetadata(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 space-y-4 overflow-y-auto h-full pb-20">
                {/* Study Information */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-foreground">
                      Study Information
                    </h4>
                    <button
                      onClick={
                        isEditingMetadata
                          ? handleSaveMetadata
                          : handleEditMetadata
                      }
                      className="text-primary hover:text-primary/80 transition-colors"
                      title={isEditingMetadata ? "Save changes" : "Edit metadata"}
                    >
                      {isEditingMetadata ? (
                        <Save className="w-4 h-4" />
                      ) : (
                        <Edit className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Study ID:</span>
                      <span className="text-foreground font-mono">{resolvedParams.patientId}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Patient:</span>
                      <span className="text-foreground">
                        {metadata?.studyInfo?.patientName ||
                          currentPatient?.name ||
                          studyData?.patientName ||
                          `Patient ${resolvedParams.patientId}`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Study Date:</span>
                      <span className="text-foreground">
                        {metadata?.studyInfo?.studyDate ||
                          currentPatient?.date ||
                          new Date().toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Modality:</span>
                      <span className="text-foreground">
                        {metadata?.studyInfo?.modality || "MRI"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Body Part:</span>
                      <span className="text-foreground">
                        {metadata?.studyInfo?.bodyPart ||
                          currentPatient?.bodyPart ||
                          "Knee"}
                      </span>
                    </div>
                    {/* AI Final Diagnosis in Study Information */}
                    <div className="border-t border-border pt-3 mt-3">
                      <span className="text-muted-foreground text-xs">
                        AI Final Diagnosis:
                      </span>
                      <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded">
                        <div className="text-sm font-semibold text-yellow-800 dark:text-yellow-300">
                          Likely ACL Tear
                        </div>
                        <div className="text-xs text-yellow-700 dark:text-yellow-400 mt-1">
                          ACL Probability: 72% | Meniscal Probability: 64%
                        </div>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-muted-foreground text-xs">
                        Status:
                      </span>
                      {isEditingMetadata ? (
                        <select
                          value={editMetadataForm.status}
                          onChange={(e) => {
                            setEditMetadataForm({
                              ...editMetadataForm,
                              status: e.target.value,
                            });
                            setHasUnsavedChanges(true);
                          }}
                          className="w-full px-2 py-1 text-xs bg-background border border-border rounded text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Complete">Complete</option>
                        </select>
                      ) : (
                        <div className="flex items-center justify-between">
                          <span className="text-foreground text-sm">
                            {metadata?.status || currentPatient?.status || "Pending"}
                          </span>
                          <button
                            onClick={handleStatusEdit}
                            className="text-primary hover:text-primary/80 transition-colors"
                            title="Edit status"
                          >
                            <Edit className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Current Slice Info */}
                <div className="space-y-3">
                  <h4 className="font-medium text-foreground">
                    Current Slice ({currentSlice})
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Position:</span>
                      <span className="text-foreground">
                        {currentSlice} of {totalSlices}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Location:</span>
                      <span className="text-foreground">
                        {-15 + currentSlice * 3} mm
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Window Level:</span>
                      <span className="text-foreground">350</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Window Width:</span>
                      <span className="text-foreground">1500</span>
                    </div>
                  </div>
                </div>

                {/* AI Analysis */}
                <div className="space-y-3">
                  <h4 className="font-medium text-foreground">AI Analysis</h4>
                  <div className="space-y-2 text-sm">
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="text-red-700 dark:text-red-300 font-medium">ACL Tear</span>
                        <span className="text-red-600 dark:text-red-400 font-bold">72%</span>
                      </div>
                      <p className="text-red-600 dark:text-red-400 text-xs mt-1">
                        High probability detected
                      </p>
                    </div>
                    <div className="p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="text-orange-700 dark:text-orange-300 font-medium">
                          Meniscus Tear
                        </span>
                        <span className="text-orange-600 dark:text-orange-400 font-bold">64%</span>
                      </div>
                      <p className="text-orange-600 dark:text-orange-400 text-xs mt-1">
                        Moderate probability
                      </p>
                    </div>
                  </div>
                </div>

                {/* Equipment Info */}
                <div className="space-y-3">
                  <h4 className="font-medium text-foreground">Equipment</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Manufacturer:</span>
                      <span className="text-foreground">
                        {metadata?.equipment?.manufacturer || "Siemens"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Model:</span>
                      <span className="text-foreground">
                        {metadata?.equipment?.model || "MAGNETOM Aera"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Software:</span>
                      <span className="text-foreground">
                        {metadata?.equipment?.software || "syngo MR E11"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Remarks */}
                <div className="space-y-3">
                  <h4 className="font-medium text-foreground">Remarks</h4>
                  {isEditingMetadata ? (
                    <textarea
                      value={editMetadataForm.remarks}
                      onChange={(e) => {
                        setEditMetadataForm({
                          ...editMetadataForm,
                          remarks: e.target.value,
                        });
                        setHasUnsavedChanges(true);
                      }}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                      rows={3}
                      placeholder="Enter remarks or notes..."
                    />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {metadata?.remarks || "No remarks available"}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACL/Meniscal Filter Popup */}
          {showFilterPopup && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
              <div className="bg-card p-6 rounded-lg shadow-xl max-w-sm w-full mx-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-foreground">Tear Filters</h3>
                  <button
                    onClick={() => setShowFilterPopup(false)}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Enable enhancement filters to highlight specific tear types in the MRI images.
                  </p>
                  <div className="space-y-3">
                    <label className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-primary bg-background border-border rounded focus:ring-primary focus:ring-2"
                      />
                      <div>
                        <span className="text-sm font-medium text-foreground">ACL Enhancement</span>
                        <div className="text-xs text-muted-foreground">Highlight ACL tear patterns</div>
                      </div>
                    </label>
                    <label className="flex items-center space-x-3">
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-primary bg-background border-border rounded focus:ring-primary focus:ring-2"
                      />
                      <div>
                        <span className="text-sm font-medium text-foreground">Meniscal Enhancement</span>
                        <div className="text-xs text-muted-foreground">Highlight meniscal tear patterns</div>
                      </div>
                    </label>
                  </div>
                </div>
                <div className="flex justify-end mt-6">
                  <button
                    onClick={() => setShowFilterPopup(false)}
                    className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>
    </div>
  );
}