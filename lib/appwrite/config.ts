// Appwrite configuration
export const appwriteConfig = {
  endpoint: process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || 'https://cloud.appwrite.io/v1',
  projectId: process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || '',
  databaseId: process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || '',
  
  // Collections
  usersCollectionId: process.env.NEXT_PUBLIC_APPWRITE_USERS_COLLECTION_ID || '',
  patientsCollectionId: process.env.NEXT_PUBLIC_APPWRITE_PATIENTS_COLLECTION_ID || '',
  studiesCollectionId: process.env.NEXT_PUBLIC_APPWRITE_STUDIES_COLLECTION_ID || '',
  reportsCollectionId: process.env.NEXT_PUBLIC_APPWRITE_REPORTS_COLLECTION_ID || '',
  metadataCollectionId: process.env.NEXT_PUBLIC_APPWRITE_METADATA_COLLECTION_ID || '',
  
  // Storage
  storageId: process.env.NEXT_PUBLIC_APPWRITE_STORAGE_ID || '',
  
  // Functions
  aiAnalysisFunctionId: process.env.NEXT_PUBLIC_APPWRITE_AI_FUNCTION_ID || '',
  // Function for converting DICOM to PNG
  dicomConvertFunctionId: process.env.NEXT_PUBLIC_APPWRITE_DICOM_FUNCTION_ID || '',
};