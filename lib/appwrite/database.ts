import { ID, Query, Models } from 'appwrite';
import { databases } from './client';
import { appwriteConfig } from './config';

function isDatabaseNotFoundError(err: any): boolean {
  if (!err) return false;
  const msg = (err.message || '').toString().toLowerCase();
  if (msg.includes('database not found') || msg.includes('project with the requested id could not be found')) return true;
  return false;
}

function isNetworkOrCorsError(err: any): boolean {
  if (!err) return false;
  const msg = (err.message || '').toString().toLowerCase();
  return msg.includes('failed to fetch') || msg.includes('network') || msg.includes('cors') || msg.includes('access-control') || msg.includes('origin') || msg.includes('401') || msg.includes('403');
}

// Database collection interfaces
export interface Patient extends Models.Document {
  patientId: string;
  name: string;
  gender: string;
  dateOfBirth: string;
  phone?: string;
  email?: string;
  medicalHistory?: string;
  allergies?: string;
  currentMedications?: string;
}

export interface Study extends Models.Document {
  studyId: string;
  patientId: string;
  studyType: string;
  studyDate: string;
  description?: string;
  bodyPart: string;
  // note: schema in Appwrite expects these fields: studyId, patientId, studyType, studyDate, description, bodyPart, fileIds, status
  fileIds?: string[];
  status?: 'pending' | 'in-progress' | 'completed' | 'reported';
}

export interface Report extends Models.Document {
  reportId: string;
  studyId: string;
  patientId: string;
  findings: string;
  impression: string;
  recommendations?: string;
  radiologistId: string;
  reportDate: string;
  status: 'draft' | 'preliminary' | 'final' | 'amended';
  urgencyLevel: 'routine' | 'urgent' | 'stat';
  followUpRequired: boolean;
  followUpDate?: string;
  templateUsed?: string;
  createdBy: string;
}

export interface StudyMetadata extends Models.Document {
  studyId: string;
  patientName: string;
  patientId: string;
  studyDate: string;
  studyTime: string;
  modality: string;
  studyDescription: string;
  seriesCount: number;
  imageCount: number;
  studyInstanceUID: string;
  accessionNumber?: string;
  referringPhysician?: string;
  performingPhysician?: string;
  institutionName?: string;
  manufacturerModel?: string;
  sliceThickness?: number;
  pixelSpacing?: string;
  imageOrientation?: string;
  windowCenter?: number;
  windowWidth?: number;
  rescaleIntercept?: number;
  rescaleSlope?: number;
}

class DatabaseService {
  // Patient CRUD operations
  async createPatient(patientData: Omit<Patient, keyof Models.Document>): Promise<Patient> {
    try {
      const response = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.patientsCollectionId,
        ID.unique(),
        patientData
      );
      return response as unknown as Patient;
    } catch (error) {
      console.error('Error creating patient:', error);
      throw error;
    }
  }

  async getPatient(patientId: string): Promise<Patient> {
    try {
      const response = await databases.getDocument(
        appwriteConfig.databaseId,
        appwriteConfig.patientsCollectionId,
        patientId
      );
      return response as unknown as Patient;
    } catch (error) {
      console.error('Error getting patient:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found while getting patient. Returning null.');
        return null as unknown as Patient;
      }
      throw error;
    }
  }

  async updatePatient(patientId: string, updates: Partial<Patient>): Promise<Patient> {
    try {
      const response = await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.patientsCollectionId,
        patientId,
        updates
      );
      return response as unknown as Patient;
    } catch (error) {
      console.error('Error updating patient:', error);
      throw error;
    }
  }

  async deletePatient(patientId: string): Promise<void> {
    try {
      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.patientsCollectionId,
        patientId
      );
    } catch (error) {
      console.error('Error deleting patient:', error);
      throw error;
    }
  }

  async listPatients(limit: number = 25, offset: number = 0, searchQuery?: string): Promise<Models.DocumentList<Patient>> {
    try {
      const queries = [
        Query.limit(limit),
        Query.offset(offset),
        Query.orderDesc('$createdAt')
      ];

      if (searchQuery) {
        queries.push(Query.search('name', searchQuery));
      }

      const response = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.patientsCollectionId,
        queries
      );
      return response as unknown as Models.DocumentList<Patient>;
    } catch (error) {
      console.error('Error listing patients:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found. Check NEXT_PUBLIC_APPWRITE_DATABASE_ID in your .env and that the database exists. Returning empty list.');
        return { total: 0, documents: [] } as unknown as Models.DocumentList<Patient>;
      }
      throw error;
    }
  }

  // Study CRUD operations
  async createStudy(studyData: Omit<Study, keyof Models.Document>): Promise<Study> {
    try {
      const response = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.studiesCollectionId,
        ID.unique(),
        studyData
      );
      return response as unknown as Study;
    } catch (error) {
      console.error('Error creating study:', error);
      throw error;
    }
  }

  async getStudy(studyId: string): Promise<Study> {
    try {
      const response = await databases.getDocument(
        appwriteConfig.databaseId,
        appwriteConfig.studiesCollectionId,
        studyId
      );
      return response as unknown as Study;
    } catch (error) {
      console.error('Error getting study:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found while getting study. Returning null.');
        return null as unknown as Study;
      }
      throw error;
    }
  }

  async updateStudy(studyId: string, updates: Partial<Study>): Promise<Study> {
    try {
      const response = await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.studiesCollectionId,
        studyId,
        updates
      );
      return response as unknown as Study;
    } catch (error) {
      console.error('Error updating study:', error);
      throw error;
    }
  }

  async deleteStudy(studyId: string): Promise<void> {
    try {
      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.studiesCollectionId,
        studyId
      );
    } catch (error) {
      console.error('Error deleting study:', error);
      throw error;
    }
  }

  async listStudies(limit: number = 25, offset: number = 0, patientId?: string): Promise<Models.DocumentList<Study>> {
    try {
      const queries = [
        Query.limit(limit),
        Query.offset(offset),
        Query.orderDesc('$createdAt')
      ];

      if (patientId) {
        queries.push(Query.equal('patientId', patientId));
      }

      const response = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.studiesCollectionId,
        queries
      );
      return response as unknown as Models.DocumentList<Study>;
    } catch (error) {
      console.error('Error listing studies:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found. Check NEXT_PUBLIC_APPWRITE_DATABASE_ID in your .env and that the database exists. Returning empty list.');
        return { total: 0, documents: [] } as unknown as Models.DocumentList<Study>;
      }
      throw error;
    }
  }

  // Report CRUD operations
  async createReport(reportData: Omit<Report, keyof Models.Document>): Promise<Report> {
    try {
      const response = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        ID.unique(),
        reportData
      );
      return response as unknown as Report;
    } catch (error) {
      console.error('Error creating report:', error);
      throw error;
    }
  }

  async getReport(reportId: string): Promise<Report> {
    try {
      const response = await databases.getDocument(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        reportId
      );
      return response as unknown as Report;
    } catch (error) {
      console.error('Error getting report:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found while getting report. Returning null.');
        return null as unknown as Report;
      }
      throw error;
    }
  }

  async updateReport(reportId: string, updates: Partial<Report>): Promise<Report> {
    try {
      const response = await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        reportId,
        updates
      );
      return response as unknown as Report;
    } catch (error) {
      console.error('Error updating report:', error);
      throw error;
    }
  }

  async deleteReport(reportId: string): Promise<void> {
    try {
      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        reportId
      );
    } catch (error) {
      console.error('Error deleting report:', error);
      throw error;
    }
  }

  async listReports(limit: number = 25, offset: number = 0, patientId?: string, studyId?: string): Promise<Models.DocumentList<Report>> {
    try {
      const queries = [
        Query.limit(limit),
        Query.offset(offset),
        Query.orderDesc('$createdAt')
      ];

      if (patientId) {
        queries.push(Query.equal('patientId', patientId));
      }

      if (studyId) {
        queries.push(Query.equal('studyId', studyId));
      }

      const response = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.reportsCollectionId,
        queries
      );
      return response as unknown as Models.DocumentList<Report>;
    } catch (error) {
      console.error('Error listing reports:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found. Check NEXT_PUBLIC_APPWRITE_DATABASE_ID in your .env and that the database exists. Returning empty list.');
        return { total: 0, documents: [] } as unknown as Models.DocumentList<Report>;
      }
      throw error;
    }
  }

  // Study Metadata CRUD operations
  async createStudyMetadata(metadataData: Omit<StudyMetadata, keyof Models.Document>): Promise<StudyMetadata> {
    try {
      const response = await databases.createDocument(
        appwriteConfig.databaseId,
        appwriteConfig.metadataCollectionId,
        ID.unique(),
        metadataData
      );
      return response as unknown as StudyMetadata;
    } catch (error) {
      console.error('Error creating study metadata:', error);
      throw error;
    }
  }

  async getStudyMetadata(metadataId: string): Promise<StudyMetadata> {
    try {
      const response = await databases.getDocument(
        appwriteConfig.databaseId,
        appwriteConfig.metadataCollectionId,
        metadataId
      );
      return response as unknown as StudyMetadata;
    } catch (error) {
      console.error('Error getting study metadata:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found while getting study metadata. Returning null.');
        return null as unknown as StudyMetadata;
      }
      throw error;
    }
  }

  async getStudyMetadataByStudyId(studyId: string): Promise<StudyMetadata | null> {
    try {
      const response = await databases.listDocuments(
        appwriteConfig.databaseId,
        appwriteConfig.metadataCollectionId,
        [Query.equal('studyId', studyId), Query.limit(1)]
      );
      return response.documents.length > 0 ? response.documents[0] as unknown as StudyMetadata : null;
    } catch (error) {
      console.error('Error getting study metadata by study ID:', error);
      if (isDatabaseNotFoundError(error)) {
        console.warn('Appwrite database not found while listing study metadata. Returning null.');
        return null;
      }
      throw error;
    }
  }

  async updateStudyMetadata(metadataId: string, updates: Partial<StudyMetadata>): Promise<StudyMetadata> {
    try {
      const response = await databases.updateDocument(
        appwriteConfig.databaseId,
        appwriteConfig.metadataCollectionId,
        metadataId,
        updates
      );
      return response as unknown as StudyMetadata;
    } catch (error) {
      console.error('Error updating study metadata:', error);
      throw error;
    }
  }

  async deleteStudyMetadata(metadataId: string): Promise<void> {
    try {
      await databases.deleteDocument(
        appwriteConfig.databaseId,
        appwriteConfig.metadataCollectionId,
        metadataId
      );
    } catch (error) {
      console.error('Error deleting study metadata:', error);
      throw error;
    }
  }

  // Dashboard helper methods
  async getDashboardStats(userId: string): Promise<{
    totalPatients: number;
    totalStudies: number;
    pendingReports: number;
    recentStudies: Study[];
  }> {
    try {
      // Use best-effort for the pendingReportsCount query so dashboard still loads when DB is missing or CORS fails
      const patientsPromise = this.listPatients(1);
      const studiesPromise = this.listStudies(1);
      const recentStudiesPromise = this.listStudies(5);

      let pendingReportsPromise = Promise.resolve({ total: 0, documents: [] } as unknown as Models.DocumentList<Report>);
      try {
        pendingReportsPromise = databases.listDocuments(
          appwriteConfig.databaseId,
          appwriteConfig.reportsCollectionId,
          [Query.equal('status', 'draft'), Query.limit(1)]
        );
      } catch (err) {
        // If construction/runtime throws synchronously, fallback
        console.warn('Could not initiate pending reports query:', err);
      }

      const [patientsCount, studiesCount, pendingReportsCount, recentStudies] = await Promise.all([
        patientsPromise,
        studiesPromise,
        pendingReportsPromise.catch((dbErr) => {
          console.warn('Could not list pending reports from Appwrite:', dbErr);
          if (isDatabaseNotFoundError(dbErr) || isNetworkOrCorsError(dbErr)) {
            return { total: 0, documents: [] } as unknown as Models.DocumentList<Report>;
          }
          throw dbErr;
        }),
        recentStudiesPromise
      ]);

      return {
        totalPatients: patientsCount.total,
        totalStudies: studiesCount.total,
        pendingReports: pendingReportsCount.total,
        recentStudies: recentStudies.documents
      };
    } catch (error) {
      console.error('Error getting dashboard stats:', error);
      throw error;
    }
  }
}

export const databaseService = new DatabaseService();