'use client';

import React, { use } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, FileText, Image, Settings } from "lucide-react";

interface FileFolderProps {
  params: Promise<{ userId: string; patientId: string }>;
}

export default function FileFolder({ params }: FileFolderProps) {
  const resolvedParams = use(params);
  const router = useRouter();

  const handleViewImages = () => {
    router.push(`/${resolvedParams.userId}/file-folder/${resolvedParams.patientId}/images`);
  };

  const handleViewReport = () => {
    router.push(`/${resolvedParams.userId}/report/${resolvedParams.patientId}`);
  };

  const handleViewDicom = () => {
    router.push(`/${resolvedParams.userId}/dicom-viewer/${resolvedParams.patientId}`);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Patient File Folder</h1>
          <p className="text-muted-foreground">Patient ID: {resolvedParams.patientId}</p>
        </div>
      </div>

      {/* Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div
          onClick={handleViewImages}
          className="bg-card p-6 rounded-lg border border-border hover:bg-muted cursor-pointer transition-colors"
        >
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
              <Image className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">View Images</h3>
              <p className="text-sm text-muted-foreground">Browse patient images</p>
            </div>
          </div>
        </div>

        <div
          onClick={handleViewReport}
          className="bg-card p-6 rounded-lg border border-border hover:bg-muted cursor-pointer transition-colors"
        >
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-success" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">View Report</h3>
              <p className="text-sm text-muted-foreground">Patient medical report</p>
            </div>
          </div>
        </div>

        <div
          onClick={handleViewDicom}
          className="bg-card p-6 rounded-lg border border-border hover:bg-muted cursor-pointer transition-colors"
        >
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-info/10 rounded-lg flex items-center justify-center">
              <Settings className="w-6 h-6 text-info" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">DICOM Viewer</h3>
              <p className="text-sm text-muted-foreground">Advanced medical imaging</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}