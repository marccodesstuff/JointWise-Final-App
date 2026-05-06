'use client';

import React, { useState, useEffect, use } from "react";
import { Search, X, FileText, Plus, FolderOpen, Edit, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../context/AuthContext";
import { databaseService, Patient } from "../../../lib/appwrite/database";

interface PatientRecordProps {
  params: Promise<{ userId: string }>;
}

export default function PatientRecord({ params }: PatientRecordProps) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { user, isAuthenticated } = useAuth();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddPatientForm, setShowAddPatientForm] = useState(false);

  // Load patients from Appwrite
  useEffect(() => {
    const loadPatients = async () => {
      if (!user || !isAuthenticated) {
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        const response = await databaseService.listPatients(50, 0, searchTerm);
        setPatients(response.documents);
      } catch (err) {
        console.error('Error loading patients:', err);
        setError('Failed to load patients. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    loadPatients();
  }, [user, isAuthenticated, searchTerm]);

  const filteredPatients = patients.filter((patient: Patient) =>
    patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    patient.phone?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handlePatientClick = (patient: Patient) => {
    router.push(`/${resolvedParams.userId}/file-folder/${patient.$id}/images`);
  };

  const handleAddPatient = () => {
    setShowAddPatientForm(true);
  };

  const handleDeletePatient = async (patientId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this patient? This action cannot be undone.')) {
      return;
    }

    try {
      await databaseService.deletePatient(patientId);
      setPatients(patients.filter(p => p.$id !== patientId));
    } catch (err) {
      console.error('Error deleting patient:', err);
      alert('Failed to delete patient. Please try again.');
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Patient Records</h1>
          <p className="text-muted-foreground">Manage and view all patient records</p>
        </div>
        <button 
          onClick={handleAddPatient}
          className="bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors flex items-center space-x-2"
        >
          <Plus className="w-4 h-4" />
          <span>Add Patient</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <input
          type="text"
          placeholder="Search patients by name, email, or phone..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-input border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          disabled={isLoading}
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm("")}
            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Patient List */}
      <div className="bg-card rounded-lg border border-border">
        <div className="p-6">
          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full"></div>
              <span className="ml-2 text-muted-foreground">Loading patients...</span>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="text-center py-8">
              <p className="text-destructive mb-2">{error}</p>
              <button
                onClick={() => window.location.reload()}
                className="text-primary hover:text-primary/80 text-sm font-medium"
              >
                Try again
              </button>
            </div>
          )}

          {/* Patient List */}
          {!isLoading && !error && (
            <div className="space-y-2">
              {filteredPatients.length === 0 ? (
                <div className="text-center py-8">
                  {patients.length === 0 ? (
                    <div>
                      <p className="text-muted-foreground mb-2">No patients yet</p>
                      <button
                        onClick={handleAddPatient}
                        className="text-primary hover:text-primary/80 text-sm font-medium"
                      >
                        Add your first patient
                      </button>
                    </div>
                  ) : (
                    <p className="text-muted-foreground">No patients match your search</p>
                  )}
                </div>
              ) : (
                filteredPatients.map((patient: Patient) => (
                  <div
                    key={patient.$id}
                    onClick={() => handlePatientClick(patient)}
                    className="flex items-center justify-between p-4 bg-muted/50 rounded-lg hover:bg-muted cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                        <FolderOpen className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{patient.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {patient.gender}
                          {patient.email && ` • ${patient.email}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="text-sm text-foreground">
                          {new Date(patient.$createdAt).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          DOB: {new Date(patient.dateOfBirth).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            // Navigate to edit patient form
                            router.push(`/${resolvedParams.userId}/patient-record/edit/${patient.$id}`);
                          }}
                          className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                          title="Edit patient"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => handleDeletePatient(patient.$id, e)}
                          className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
                          title="Delete patient"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Placeholder for Add Patient Form Modal/Dialog - would implement with shadcn/ui Dialog */}
      {showAddPatientForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card p-6 rounded-lg border border-border w-full max-w-md">
            <h2 className="text-xl font-semibold mb-4">Add Patient Form</h2>
            <p className="text-muted-foreground">
              Add patient form implementation would go here using shadcn/ui components.
            </p>
            <div className="flex justify-end space-x-2 mt-4">
              <button
                onClick={() => setShowAddPatientForm(false)}
                className="px-4 py-2 text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => setShowAddPatientForm(false)}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}