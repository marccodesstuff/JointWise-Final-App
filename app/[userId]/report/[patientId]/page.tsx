'use client';

import React, { useState, use } from "react";
import {
  Save,
  ChevronLeft,
  FileText,
  AlertCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";

interface ReportProps {
  params: Promise<{ userId: string; patientId: string }>;
}

export default function Report({ params }: ReportProps) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [patientNotes, setPatientNotes] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [recommendations, setRecommendations] = useState("");

  const handleBack = () => {
    router.back();
  };

  const handleSaveReport = () => {
    const report = {
      patientId: resolvedParams.patientId,
      diagnosis,
      recommendations,
      notes: patientNotes,
      date: new Date().toISOString(),
    };
    
    // Save to localStorage
    const reportsKey = `report_${resolvedParams.patientId}`;
    localStorage.setItem(reportsKey, JSON.stringify(report));
    
    alert('Report saved successfully!');
  };

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Main Report Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex-shrink-0 bg-card border-b border-border p-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleBack}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-2">
              <FileText className="w-5 h-5 text-primary" />
              <h1 className="text-xl font-semibold text-foreground">
                Medical Report
              </h1>
            </div>
          </div>
          <button
            onClick={handleSaveReport}
            className="flex items-center space-x-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Save Report</span>
          </button>
        </div>

        {/* Patient Info Bar */}
        <div className="flex-shrink-0 bg-muted/50 p-4 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-foreground">
                Patient ID: {resolvedParams.patientId}
              </h2>
              <p className="text-sm text-muted-foreground">
                Report Date: {new Date().toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>

        {/* Report Form */}
        <div className="flex-1 p-6 overflow-auto">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* AI Analysis Summary */}
            <div className="bg-card border border-border rounded-lg p-6">
              <div className="flex items-center space-x-2 mb-4">
                <AlertCircle className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-foreground">AI Analysis Summary</h3>
              </div>
              <div className="space-y-3">
                <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-red-700 dark:text-red-300 font-medium">ACL Tear</span>
                    <span className="text-red-600 dark:text-red-400 font-bold">72%</span>
                  </div>
                  <p className="text-red-600 dark:text-red-400 text-sm mt-1">
                    High probability detected - Recommend clinical correlation
                  </p>
                </div>
                <div className="p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="text-orange-700 dark:text-orange-300 font-medium">
                      Meniscus Tear
                    </span>
                    <span className="text-orange-600 dark:text-orange-400 font-bold">64%</span>
                  </div>
                  <p className="text-orange-600 dark:text-orange-400 text-sm mt-1">
                    Moderate probability - Further evaluation recommended
                  </p>
                </div>
              </div>
            </div>

            {/* Diagnosis Section */}
            <div className="bg-card border border-border rounded-lg p-6">
              <label className="block mb-2">
                <span className="text-sm font-medium text-foreground">Clinical Diagnosis</span>
              </label>
              <textarea
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Enter clinical diagnosis based on imaging findings and patient history..."
                className="w-full h-32 bg-background border border-border rounded-lg p-4 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
              />
            </div>

            {/* Recommendations Section */}
            <div className="bg-card border border-border rounded-lg p-6">
              <label className="block mb-2">
                <span className="text-sm font-medium text-foreground">Recommendations</span>
              </label>
              <textarea
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                placeholder="Enter treatment recommendations, follow-up plans, or additional tests needed..."
                className="w-full h-32 bg-background border border-border rounded-lg p-4 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
              />
            </div>

            {/* Additional Notes Section */}
            <div className="bg-card border border-border rounded-lg p-6">
              <label className="block mb-2">
                <span className="text-sm font-medium text-foreground">Additional Clinical Notes</span>
              </label>
              <textarea
                value={patientNotes}
                onChange={(e) => setPatientNotes(e.target.value)}
                placeholder="Enter any additional observations, patient symptoms, or relevant clinical information..."
                className="w-full h-48 bg-background border border-border rounded-lg p-4 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
