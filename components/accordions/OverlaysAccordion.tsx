"use client";

import { useRef, useState, ChangeEvent, DragEvent } from "react";
import { AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { canvasDimensions } from "@/lib/constants";
import { useAppStore } from "@/lib/store";

type DeviceType = keyof typeof canvasDimensions;

type OverlayItem = {
  id: string;
  url: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

export default function OverlaysAccordion() {
  const activeScreen = useAppStore((s) => s.screens[s.activeIndex]);
  const deviceType = activeScreen.deviceType as DeviceType;
  const overlays = activeScreen.overlays;
  const onAddFiles = useAppStore((s) => s.addOverlaysFromFiles);
  const onRemoveOverlay = useAppStore((s) => s.removeOverlayItem);
  const onUpdateOverlay = useAppStore((s) => s.updateOverlayItem);
  const overlaysInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingOverlays, setIsDraggingOverlays] = useState(false);

  const openOverlayFileDialog = () => overlaysInputRef.current?.click();
  const handleOverlayInput = (e: ChangeEvent<HTMLInputElement>) => onAddFiles(e.target.files);
  const handleOverlayDragEnter = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); setIsDraggingOverlays(true); };
  const handleOverlayDragLeave = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); setIsDraggingOverlays(false); };
  const handleOverlayDragOver = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); setIsDraggingOverlays(true); };
  const handleOverlayDrop = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); e.stopPropagation(); setIsDraggingOverlays(false); const dt = e.dataTransfer; if (dt && dt.files && dt.files.length > 0) { onAddFiles(dt.files); } };

  const dim = canvasDimensions[deviceType];

  return (
    <AccordionItem value="overlays" className="bg-white rounded-md border mb-3">
      <AccordionTrigger className="px-4">PNG Overlays</AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Add PNG or JPEG</label>
            <div
              className={`border-2 border-dashed rounded-lg p-6 text-center ${
                isDraggingOverlays ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300'
              } transition-colors cursor-pointer`}
              onDragEnter={handleOverlayDragEnter}
              onDragLeave={handleOverlayDragLeave}
              onDragOver={handleOverlayDragOver}
              onDrop={handleOverlayDrop}
              onClick={openOverlayFileDialog}
            >
              <input
                ref={overlaysInputRef}
                type="file"
                accept="image/png, image/jpeg"
                multiple
                onChange={handleOverlayInput}
                className="hidden"
              />
              <div className="flex flex-col items-center">
                <svg
                  className="w-12 h-12 mb-3 text-gray-400"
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
                <p className="mb-2 text-sm text-gray-500">
                  <span className="font-semibold">Click</span> or drag and drop
                </p>
                <p className="text-xs text-gray-500">PNG or JPEG (transparent PNG recommended)</p>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-1 mb-0">You can add multiple files at once.</p>
          </div>

          {(overlays || []).length > 0 && (
            <div className="mt-3">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2">
                {(overlays || []).map((o) => (
                  <div key={`ov-thumb-${o.id}`} className="relative border rounded-md overflow-hidden group">
                    <div className="relative w-full bg-gray-50" style={{ aspectRatio: '1 / 1' }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={o.url} alt="overlay" className="absolute inset-0 w-full h-full object-contain" />
                      <button
                        type="button"
                        onClick={() => onRemoveOverlay(o.id)}
                        className="absolute top-1 right-1 bg-red-600 text-white rounded-full p-1 shadow opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(overlays || []).length > 0 && (
            <div className="space-y-3">
              {(overlays || []).map((o) => (
                <div key={o.id} className="border rounded-md p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">Overlay</span>
                    <Button variant="destructive" size="sm" onClick={() => onRemoveOverlay(o.id)}>Delete</Button>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={o.url} alt="overlay" className="w-14 h-14 object-contain border rounded" />
                    <div className="grid grid-cols-2 gap-3 flex-1">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">X: {o.x}</label>
                        <Slider min={0} max={dim.width} value={[o.x]} onValueChange={(v) => onUpdateOverlay(o.id, { x: v[0] })} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Y: {o.y}</label>
                        <Slider min={0} max={dim.height} value={[o.y]} onValueChange={(v) => onUpdateOverlay(o.id, { y: v[0] })} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Scale: {o.scale.toFixed(2)}x</label>
                        <Slider min={0.1} max={3} step={0.05} value={[o.scale]} onValueChange={(v) => onUpdateOverlay(o.id, { scale: v[0] })} />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Rotation (°): {o.rotation}</label>
                        <Slider min={-180} max={180} value={[o.rotation]} onValueChange={(v) => onUpdateOverlay(o.id, { rotation: v[0] })} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}



