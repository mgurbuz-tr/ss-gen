"use client";

import { useState } from "react";
import { AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import ImageUpload from "@/components/ImageUpload";
import { deviceDimensions, deviceNames } from "@/lib/constants";
import { useAppStore } from "@/lib/store";

type DeviceType = keyof typeof deviceDimensions;

export default function UploadAccordion() {
  const [isFileProcessing, setIsFileProcessing] = useState(false);
  const activeScreen = useAppStore((s) => s.screens[s.activeIndex]);
  const deviceType = activeScreen.deviceType as DeviceType;
  const activeIndex = useAppStore((s) => s.activeIndex);
  const uploadedImages = useAppStore((s) => s.uploadedImages);
  const activeUploadedImage = activeScreen.uploadedImage;
  const onImageUpload = useAppStore((s) => s.handleImageUpload);
  const applyUploadedImageForCategory = useAppStore((s) => s.applyUploadedImageForCategory);
  const onBulkImageUpload = useAppStore((s) => s.handleBulkImageUpload);
  const updateActiveScreen = useAppStore((s) => s.updateActiveScreen);
  const selectDevice = useAppStore((s) => s.selectDevice);

  // Group by phone and tablet and sort by fileName
  const phoneImages = uploadedImages
    .filter(img => img.deviceType === 'phone')
    .sort((a, b) => {
      const fileNameA = a.fileName || '';
      const fileNameB = b.fileName || '';
      return fileNameA.localeCompare(fileNameB);
    });
  
  const tabletImages = uploadedImages
    .filter(img => img.deviceType === 'tablet')
    .sort((a, b) => {
      const fileNameA = a.fileName || '';
      const fileNameB = b.fileName || '';
      return fileNameA.localeCompare(fileNameB);
    });

  const renderImageGrid = (images: typeof uploadedImages, title: string) => {
    if (images.length === 0) return null;

    return (
      <div className="mt-3">
        <h4 className="text-sm font-medium text-gray-700 mb-2">{title}</h4>
        <div className="overflow-x-auto">
          <div className="flex gap-2 pb-2" style={{ minWidth: 'max-content' }}>
            {images.map((img, i) => {
              const dim = deviceDimensions[img.detectedDevice];
              return (
                <button
                  type="button"
                  key={`thumb-${title}-${i}`}
                  onClick={() => {
                    // Yalnızca uygun kategori ekranına uygula
                    applyUploadedImageForCategory(img.url, img.detectedDevice, img.fileName);
                  }}
                  className="relative border rounded-md overflow-hidden group focus:outline-none focus:ring-2 focus:ring-indigo-500 flex-shrink-0"
                  title={`${deviceNames[img.detectedDevice]} - ${dim.width}x${dim.height}`}
                  style={{ width: '120px' }}
                >
                  <div className="relative w-full bg-gray-50" style={{ aspectRatio: `${dim.width} / ${dim.height}` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="uploaded" className="absolute inset-0 w-full h-full object-contain" />
                    {activeUploadedImage === img.url && (
                      <>
                        <div className="absolute inset-0 bg-black/20" />
                        <div className="absolute top-1 right-1 bg-green-600 text-white rounded-full p-1 shadow">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      </>
                    )}
                    {/* Device info badge */}
                    <div className="absolute bottom-1 left-1 bg-black/70 text-white text-xs px-1 py-0.5 rounded">
                      {img.deviceType === 'phone' ? 'Phone' : 'Tablet'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  return (
    <AccordionItem value="upload" className="bg-white rounded-md border mb-3">
      <AccordionTrigger className="px-4">Upload ScreenShot</AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <ImageUpload
          key={`upload-${activeIndex}`}
          onImageUpload={onImageUpload}
          onBulkImageUpload={onBulkImageUpload}
          onProcessingChange={setIsFileProcessing}
        />
        
        <>
          {renderImageGrid(phoneImages, "Phone Screenshots")}
          {renderImageGrid(tabletImages, "Tablet Screenshots")}
          
          {uploadedImages.length === 0 && !isFileProcessing && (
            <div className="mt-3 text-center text-gray-500 text-sm">
              No screenshots uploaded yet
            </div>
          )}
        </>
      </AccordionContent>
    </AccordionItem>
  );
}



