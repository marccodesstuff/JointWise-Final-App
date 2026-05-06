import { ID, Models, ImageGravity, ImageFormat } from 'appwrite';
import { storage } from './client';
import { appwriteConfig } from './config';

export interface StorageFile extends Models.File {
  url?: string;
}

export interface FileUploadProgress {
  $id: string;
  progress: number;
  abort: () => void;
}

export interface DICOMFileMetadata {
  patientId: string;
  studyId: string;
  seriesNumber?: number;
  instanceNumber?: number;
  modality: string;
  bodyPart: string;
  originalFilename: string;
  fileSize: number;
  uploadedBy: string;
  uploadDate: string;
}

class StorageService {
  private bucketId = appwriteConfig.storageId;
  private isNotFoundError(err: any): boolean {
    if (!err) return false;
    const code = (err as any)?.code ?? (err as any)?.response?.status;
    const msg = ((err as any)?.message || '').toString().toLowerCase();
    return code === 404 || msg.includes('not found') || msg.includes('could not be found');
  }

  // Upload single file
  async uploadFile(
    file: File,
    metadata?: DICOMFileMetadata,
    onProgress?: (progress: FileUploadProgress) => void
  ): Promise<StorageFile> {
    try {
      const fileId = ID.unique();
      
      // Create upload promise with progress tracking
      const uploadPromise = storage.createFile(
        this.bucketId,
        fileId,
        file,
        undefined, // permissions - will use bucket permissions
        onProgress ? (progress) => {
          onProgress({
            $id: fileId,
            progress: progress.chunksUploaded / progress.chunksTotal * 100,
            abort: () => {
              // Note: Appwrite doesn't provide direct abort functionality
              // This would need to be handled at the component level
            }
          });
        } : undefined
      );

      const uploadedFile = await uploadPromise;
      
      // Add metadata as file attributes if provided
      if (metadata) {
        // Store metadata in the file's metadata field or separate collection
        // For now, we'll return the file with metadata attached
        return {
          ...uploadedFile,
          url: this.getFileUrl(uploadedFile.$id),
          // Add custom metadata
          metadata
        } as StorageFile & { metadata: DICOMFileMetadata };
      }

      return {
        ...uploadedFile,
        url: this.getFileUrl(uploadedFile.$id)
      } as StorageFile;
    } catch (error) {
      console.error('Error uploading file:', error);
      throw error;
    }
  }

  // Upload multiple files (for DICOM series)
  async uploadFiles(
    files: File[],
    metadata?: Partial<DICOMFileMetadata>,
    onProgress?: (fileId: string, progress: FileUploadProgress) => void
  ): Promise<StorageFile[]> {
    try {
      const uploadPromises = files.map((file, index) => {
        const fileMetadata: DICOMFileMetadata = {
          ...metadata,
          originalFilename: file.name,
          fileSize: file.size,
          uploadDate: new Date().toISOString(),
          instanceNumber: metadata?.instanceNumber ? metadata.instanceNumber + index : index + 1,
        } as DICOMFileMetadata;

        return this.uploadFile(
          file,
          fileMetadata,
          onProgress ? (progress) => onProgress(file.name, progress) : undefined
        );
      });

      const results = await Promise.all(uploadPromises);
      return results;
    } catch (error) {
      console.error('Error uploading multiple files:', error);
      throw error;
    }
  }

  // Get file by ID
  async getFile(fileId: string): Promise<StorageFile> {
    try {
      const file = await storage.getFile(this.bucketId, fileId);
      return {
        ...file,
        url: this.getFileUrl(fileId)
      } as StorageFile;
    } catch (error) {
      // Do not log here; callers decide how to handle/log
      throw error as any;
    }
  }

  // Safe variant: returns null if file does not exist
  async tryGetFile(fileId: string): Promise<StorageFile | null> {
    try {
      return await this.getFile(fileId);
    } catch (err) {
      if (this.isNotFoundError(err)) return null;
      throw err;
    }
  }

  // Get file URL for viewing/downloading
  getFileUrl(fileId: string): string {
    try {
      const result = storage.getFileView(this.bucketId, fileId);
      return result.toString();
    } catch (error) {
      console.error('Error getting file URL:', error);
      throw error;
    }
  }

  // Get file download URL
  getFileDownloadUrl(fileId: string): string {
    try {
      const result = storage.getFileDownload(this.bucketId, fileId);
      return result.toString();
    } catch (error) {
      console.error('Error getting file download URL:', error);
      throw error;
    }
  }

  // Get file preview (for thumbnails)
  getFilePreview(
    fileId: string,
    width?: number,
    height?: number,
    gravity?: ImageGravity,
    quality?: number,
    borderWidth?: number,
    borderColor?: string,
    borderRadius?: number,
    opacity?: number,
    rotation?: number,
    background?: string,
    output?: ImageFormat
  ): string {
    try {
      const result = storage.getFilePreview(
        this.bucketId,
        fileId,
        width,
        height,
        gravity,
        quality,
        borderWidth,
        borderColor,
        borderRadius,
        opacity,
        rotation,
        background,
        output
      );
      return result.toString();
    } catch (error) {
      console.error('Error getting file preview:', error);
      throw error;
    }
  }

  // List files with filtering
  async listFiles(
    search?: string,
    limit: number = 25,
    offset: number = 0
  ): Promise<Models.FileList> {
    try {
      const queries = [];
      
      if (search) {
        queries.push(`search("${search}")`);
      }

      const files = await storage.listFiles(
        this.bucketId,
        queries
      );

      return files;
    } catch (error) {
      console.error('Error listing files:', error);
      throw error;
    }
  }

  // Delete file
  async deleteFile(fileId: string): Promise<void> {
    try {
      await storage.deleteFile(this.bucketId, fileId);
    } catch (error) {
      console.error('Error deleting file:', error);
      throw error;
    }
  }

  // Delete multiple files
  async deleteFiles(fileIds: string[]): Promise<void> {
    try {
      const deletePromises = fileIds.map(fileId => this.deleteFile(fileId));
      await Promise.all(deletePromises);
    } catch (error) {
      console.error('Error deleting multiple files:', error);
      throw error;
    }
  }

  // Update file metadata (this would require storing metadata in database)
  async updateFileMetadata(fileId: string, metadata: Partial<DICOMFileMetadata>): Promise<void> {
    try {
      // Note: Appwrite Storage doesn't support updating file metadata directly
      // This would need to be implemented using the database service
      // to store file metadata in a separate collection
      console.warn('File metadata updates should be handled through database service');
      throw new Error('File metadata updates not supported directly by storage service');
    } catch (error) {
      console.error('Error updating file metadata:', error);
      throw error;
    }
  }

  // Validate DICOM file
  async validateDICOMFile(file: File): Promise<boolean> {
    try {
      // Basic DICOM file validation
      // DICOM files typically start with 'DICM' at byte 128
      const buffer = await file.slice(128, 132).arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const signature = String.fromCharCode(...bytes);
      
      return signature === 'DICM';
    } catch (error) {
      console.error('Error validating DICOM file:', error);
      return false;
    }
  }

  // Get storage statistics
  async getStorageStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    fileTypes: { [key: string]: number };
  }> {
    try {
      const files = await this.listFiles(undefined, 100); // Get first 100 files for stats
      
      const stats = {
        totalFiles: files.total,
        totalSize: 0,
        fileTypes: {} as { [key: string]: number }
      };

      files.files.forEach(file => {
        stats.totalSize += file.sizeOriginal;
        
        const extension = file.name.split('.').pop()?.toLowerCase() || 'unknown';
        stats.fileTypes[extension] = (stats.fileTypes[extension] || 0) + 1;
      });

      return stats;
    } catch (error) {
      console.error('Error getting storage stats:', error);
      throw error;
    }
  }

  // Helper method to create thumbnail for DICOM files
  async createDICOMThumbnail(fileId: string): Promise<string> {
    try {
      // Create a small preview image for DICOM files
      return this.getFilePreview(
        fileId,
        200, // width
        200, // height
        ImageGravity.Center,
        80, // quality
        0, // border width
        '', // border color
        0, // border radius
        100, // opacity
        0, // rotation
        '000000', // background color
        ImageFormat.Jpg // output format
      );
    } catch (error) {
      console.error('Error creating DICOM thumbnail:', error);
      throw error;
    }
  }

  // Helper method to check if file exists
  async fileExists(fileId: string): Promise<boolean> {
    try {
      await this.getFile(fileId);
      return true;
    } catch (error) {
      return false;
    }
  }

  // Helper method to get file size
  async getFileSize(fileId: string): Promise<number> {
    try {
      const file = await this.getFile(fileId);
      return file.sizeOriginal;
    } catch (error) {
      console.error('Error getting file size:', error);
      throw error;
    }
  }
}

export const storageService = new StorageService();