"use client";

import { AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import ImageUpload from "@/components/ImageUpload";
import { deviceDimensions } from "@/lib/constants";
import { useAppStore } from "@/lib/store";

type DeviceType = keyof typeof deviceDimensions;

export default function UploadAccordion() {
  const activeScreen = useAppStore((s) => s.screens[s.activeIndex]);
  const deviceType = activeScreen.deviceType as DeviceType;
  const activeIndex = useAppStore((s) => s.activeIndex);
  const uploadedImages = useAppStore((s) => s.uploadedImages);
  const activeUploadedImage = activeScreen.uploadedImage;
  const onImageUpload = useAppStore((s) => s.handleImageUpload);
  const updateActiveScreen = useAppStore((s) => s.updateActiveScreen);
  return (
    <AccordionItem value="upload" className="bg-white rounded-md border mb-3">
      <AccordionTrigger className="px-4">Upload ScreenShot</AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <ImageUpload
          key={`${deviceType}-${activeIndex}`}
          deviceType={deviceType}
          onImageUpload={onImageUpload}
        />
        {uploadedImages.length > 0 && (
          <div className="mt-3">
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
              {uploadedImages.map((url, i) => {
                const dim = deviceDimensions[deviceType];
                return (
                  <button
                    type="button"
                    key={`thumb-${i}`}
                    onClick={() => updateActiveScreen({ uploadedImage: url })}
                    className="relative border rounded-md overflow-hidden group focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <div className="relative w-full bg-gray-50" style={{ aspectRatio: `${dim.width} / ${dim.height}` }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="uploaded" className="absolute inset-0 w-full h-full object-contain" />
                      {activeUploadedImage === url && (
                        <>
                          <div className="absolute inset-0 bg-black/20" />
                          <div className="absolute top-1 right-1 bg-green-600 text-white rounded-full p-1 shadow">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}



