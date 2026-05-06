// Main Appwrite services export (no account/auth exported because app uses demo auth)
export { databaseService } from './database';
export { storageService } from './storage';
export { appwriteConfig } from './config';

// Re-export types for convenience
export type { Patient, Study, Report, StudyMetadata } from './database';
export type { StorageFile, DICOMFileMetadata } from './storage';

// Re-export low-level Appwrite clients for DB/Storage/Functions usage
export { databases, storage, functions } from './client';