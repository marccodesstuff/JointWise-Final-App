import { NextResponse } from 'next/server';
import { databaseService } from '@/lib/appwrite/database';

/**
 * POST /api/update-study-files
 * 
 * Updates a study document to add a PNG file ID to the fileIds array.
 * This endpoint is called by the DICOM conversion function after converting a DICOM to PNG.
 * 
 * Expected body:
 * {
 *   "studyId": "study-document-id",
 *   "pngFileId": "converted-png-file-id"
 * }
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { studyId, pngFileId } = body;

    if (!studyId || !pngFileId) {
      return NextResponse.json(
        { error: 'Missing required parameters: studyId and pngFileId' },
        { status: 400 }
      );
    }

    // Get the current study to access existing fileIds
    const study = await databaseService.getStudy(studyId);
    
    // Add the new PNG file ID to the array if not already present
    const existingFileIds = study.fileIds || [];
    if (!existingFileIds.includes(pngFileId)) {
      existingFileIds.push(pngFileId);
    }

    // Update the study with the new fileIds array
    const updatedStudy = await databaseService.updateStudy(studyId, {
      fileIds: existingFileIds
    });

    return NextResponse.json(
      { 
        success: true, 
        message: 'Study files updated',
        fileIds: updatedStudy.fileIds 
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('API /update-study-files error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to update study files' },
      { status: 500 }
    );
  }
}
