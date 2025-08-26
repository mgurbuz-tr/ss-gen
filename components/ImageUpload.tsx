"use client";
import { useState, useRef, ChangeEvent, DragEvent } from "react";
import { detectDeviceType, getBestMatchingDevice } from "@/lib/constants";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

interface ImageUploadProps {
  onImageUpload: (imageUrl: string, detectedDeviceType?: string, fileName?: string) => void;
  onBulkImageUpload?: (images: Array<{url: string, detectedDevice?: string, fileName?: string}>) => Promise<void>;
  onProcessingChange?: (isProcessing: boolean) => void;
}

interface ProcessingState {
  isProcessing: boolean;
  currentFile: number;
  totalFiles: number;
  currentFileName: string;
}

const ImageUpload = ({ onImageUpload, onBulkImageUpload, onProcessingChange }: ImageUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [processingState, setProcessingState] = useState<ProcessingState>({
    isProcessing: false,
    currentFile: 0,
    totalFiles: 0,
    currentFileName: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImages, setPendingImages] = useState<Array<{url: string, detectedDevice?: string, fileName?: string}>>([]);
  const [showBulkDialog, setShowBulkDialog] = useState(false);

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      
      // Start loading state immediately
      setProcessingState({
        isProcessing: true,
        currentFile: 0,
        totalFiles: droppedFiles.length,
        currentFileName: 'Preparing files...'
      });
      onProcessingChange?.(true);
      
      // Process files in the next frame to prevent UI freezing
      await new Promise(resolve => requestAnimationFrame(resolve));
      
      handleFiles(droppedFiles);
    }
  };

  const handleFileInput = async (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files);
      
      // Start loading state immediately
      setProcessingState({
        isProcessing: true,
        currentFile: 0,
        totalFiles: selectedFiles.length,
        currentFileName: 'Preparing files...'
      });
      onProcessingChange?.(true);
      
      // Process files in the next frame to prevent UI freezing
      await new Promise(resolve => requestAnimationFrame(resolve));
      
      handleFiles(selectedFiles);
    }
  };

  const handleFiles = async (files: File[]) => {
    // Loading already started in handleFileInput, not starting again here
    if (!processingState.isProcessing) {
      setProcessingState({
        isProcessing: true,
        currentFile: 0,
        totalFiles: files.length,
        currentFileName: 'Preparing files...'
      });
      onProcessingChange?.(true);
    }
    setErrors([]);
    
    const validFiles: File[] = [];
    const newErrors: string[] = [];

    // First check all files
    files.forEach((file) => {
      if (file.type !== "image/png" && file.type !== "image/jpeg") {
        newErrors.push(`${file.name}: Only PNG or JPEG files are supported`);
      } else {
        validFiles.push(file);
      }
    });

    if (newErrors.length > 0) {
      setErrors(newErrors);
    }

    // Update total files count
    setProcessingState(prev => ({
      ...prev,
      totalFiles: validFiles.length
    }));

    // Process valid files progressively
    const processedImages: Array<{url: string, detectedDevice?: string, fileName?: string}> = [];
    
    for (let i = 0; i < validFiles.length; i++) {
      const file = validFiles[i];
      
      // Update progress
      setProcessingState(prev => ({
        ...prev,
        currentFile: i + 1,
        currentFileName: file.name
      }));
      
      try {
        // Allow UI to breathe before processing each file
        if (i > 0) {
          await new Promise(resolve => requestAnimationFrame(resolve));
        }
        
        const imageData = await processFileForBulk(file);
        processedImages.push(imageData);
        
        // Update UI every 3 files
        if ((i + 1) % 3 === 0 || i === validFiles.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      } catch (error) {
        newErrors.push(`${file.name}: Processing error`);
        setErrors(prev => [...prev, `${file.name}: Processing error`]);
      }
    }

    // Sort by file name
    processedImages.sort((a, b) => {
      const fileNameA = a.fileName || '';
      const fileNameB = b.fileName || '';
      return fileNameA.localeCompare(fileNameB);
    });

    // Show dialog if multiple files and onBulkImageUpload function is available
    if (processedImages.length > 1 && onBulkImageUpload) {
      setPendingImages(processedImages);
      setShowBulkDialog(true);
    } else if (processedImages.length === 1) {
      // If single file, upload directly
      const imageData = processedImages[0];
      onImageUpload(imageData.url, imageData.detectedDevice, imageData.fileName);
    }

    setUploadedFiles(prev => [...prev, ...validFiles]);
    setProcessingState(prev => ({ ...prev, isProcessing: false }));
    onProcessingChange?.(false);
  };

  const processFile = (file: File): Promise<void> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        const img = new Image();

        img.onload = () => {
          try {
            // Automatically detect device type
            const deviceCategory = detectDeviceType(img.width, img.height);
            const bestMatchingDevice = getBestMatchingDevice(img.width, img.height);
            
            // Image is valid, pass to parent with detected device info
            if (e.target?.result) {
              onImageUpload(e.target.result as string, bestMatchingDevice, file.name);
              resolve();
            } else {
              reject(new Error('File could not be read'));
            }
          } catch (error) {
            reject(error);
          }
        };

        img.onerror = () => reject(new Error('Image could not be loaded'));
        img.src = e.target?.result as string;
      };

      reader.onerror = () => reject(new Error('File could not be read'));
      reader.readAsDataURL(file);
    });
  };

  const processFileForBulk = (file: File): Promise<{url: string, detectedDevice?: string, fileName?: string}> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        const img = new Image();

        img.onload = () => {
          try {
            // Automatically detect device type
            const deviceCategory = detectDeviceType(img.width, img.height);
            const bestMatchingDevice = getBestMatchingDevice(img.width, img.height);
            
            // Image is valid, return image data
            if (e.target?.result) {
              resolve({
                url: e.target.result as string,
                detectedDevice: bestMatchingDevice,
                fileName: file.name
              });
            } else {
              reject(new Error('File could not be read'));
            }
          } catch (error) {
            reject(error);
          }
        };

        img.onerror = () => reject(new Error('Image could not be loaded'));
        img.src = e.target?.result as string;
      };

      reader.onerror = () => reject(new Error('File could not be read'));
      reader.readAsDataURL(file);
    });
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleBulkUploadConfirm = () => {
    if (onBulkImageUpload && pendingImages.length > 0) {
      onBulkImageUpload(pendingImages);
    }
    setShowBulkDialog(false);
    setPendingImages([]);
  };

  const handleBulkUploadCancel = () => {
    // Sadece ilk resmi upload et
    if (pendingImages.length > 0) {
      const firstImage = pendingImages[0];
      onImageUpload(firstImage.url, firstImage.detectedDevice, firstImage.fileName);
    }
    setShowBulkDialog(false);
    setPendingImages([]);
  };

  return (
    <>
      <AlertDialog open={showBulkDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Multiple Screenshots Detected</AlertDialogTitle>
            <AlertDialogDescription>
              You have uploaded {pendingImages.length} screenshots. Would you like to create a separate screen for each screenshot?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleBulkUploadCancel}>
              No, use only the first one
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleBulkUploadConfirm}>
              Yes, create screen for all
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <div>
      <div
        className={`border-2 border-dashed rounded-lg p-6 text-center ${
          isDragging
            ? "border-indigo-500 bg-indigo-50 dark:bg-blue-900/20"
            : errors.length > 0
            ? "border-red-500 bg-red-50"
            : processingState.isProcessing
            ? "border-indigo-300 bg-indigo-25"
            : "border-gray-300 dark:border-gray-700"
        } transition-colors ${processingState.isProcessing ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={processingState.isProcessing ? undefined : handleButtonClick}
      >
        <input
          type="file"
          accept="image/png, image/jpeg"
          multiple
          onChange={handleFileInput}
          ref={fileInputRef}
          className="hidden"
        />
        <div className="flex flex-col items-center">
          {processingState.isProcessing ? (
            <>
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500 mb-3"></div>
              <p className="text-sm text-gray-600 font-medium">
                {processingState.totalFiles > 0 
                  ? `Processing ${processingState.currentFile} / ${processingState.totalFiles} files...`
                  : 'Processing photos...'
                }
              </p>
              {processingState.currentFileName && processingState.totalFiles > 0 && (
                <p className="text-xs text-gray-500 mt-1 max-w-xs truncate">
                  {processingState.currentFileName}
                </p>
              )}
              {processingState.totalFiles > 0 && (
                <div className="w-full max-w-xs bg-gray-200 rounded-full h-2 mt-2">
                  <div 
                    className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                    style={{ 
                      width: `${(processingState.currentFile / processingState.totalFiles) * 100}%` 
                    }}
                  ></div>
                </div>
              )}
            </>
          ) : (
            <>
              <svg
                className={`w-12 h-12 mb-3 ${
                  errors.length > 0 ? "text-red-400" : "text-gray-400"
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              <p className="mb-2 text-sm text-gray-500 dark:text-gray-400">
                <span className="font-semibold">Select photo(s)</span> or drag and drop
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                PNG or JPEG files (You can select multiple)
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-0">
                Will be automatically detected as phone or tablet based on photo size
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                Take screenshots from real device or simulator.
              </p>
              {uploadedFiles.length > 0 && !processingState.isProcessing && (
                <p className="mt-2 text-sm text-green-500">
                  {uploadedFiles.length} files uploaded successfully
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {errors.length > 0 && (
        <div className="mt-2 space-y-1">
          {errors.map((error, index) => (
            <p key={index} className="text-sm text-red-500">{error}</p>
          ))}
        </div>
      )}
      </div>
    </>
  );
};

export default ImageUpload;
