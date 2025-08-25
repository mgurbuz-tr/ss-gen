"use client";

import { AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { deviceDimensions } from "@/lib/constants";
import { useAppStore } from "@/lib/store";

type DeviceType = keyof typeof deviceDimensions;

export default function DeviceSettingsAccordion() {
  const activeScreen = useAppStore((s) => s.screens[s.activeIndex]);
  const deviceType = activeScreen.deviceType as DeviceType;
  const bezelColor = activeScreen.bezelColor;
  const bezelWidth = activeScreen.bezelWidth;
  const borderRadius = activeScreen.borderRadius;
  const bezelTopDistance = activeScreen.bezelTopDistance;
  const deviceSizeFactor = activeScreen.deviceSizeFactor;
  const onPatch = useAppStore((s) => s.patchSettings);
  
  return (
    <AccordionItem value="deviceSettings" className="bg-white rounded-md border mb-3">
      <AccordionTrigger className="px-4">Device Settings</AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Bezel Color</label>
            <div className="flex items-center space-x-2">
              <Input
                type="color"
                value={bezelColor}
                onChange={(e) => onPatch({ bezelColor: e.target.value })}
                className="h-8 w-10 p-0"
              />
              <Input
                type="text"
                value={bezelColor.replace('#', '')}
                onChange={(e) => {
                  const hex = e.target.value.replace(/[^0-9A-Fa-f]/g, '').slice(0, 6);
                  onPatch({ bezelColor: `#${hex}` });
                }}
                className="flex-1 h-8 text-xs"
                maxLength={6}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Bezel Width: {bezelWidth}px</label>
            <Slider
              min={0}
              max={50}
              value={[bezelWidth]}
              onValueChange={(v) => onPatch({ bezelWidth: v[0] })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Border Radius: {borderRadius}px</label>
            <Slider
              min={0}
              max={60}
              value={[borderRadius]}
              onValueChange={(v) => onPatch({ borderRadius: v[0] })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Device Position: {bezelTopDistance}px</label>
            <Slider
              min={-deviceDimensions[deviceType].height / 2}
              max={deviceDimensions[deviceType].height / 2}
              value={[bezelTopDistance]}
              onValueChange={(v) => onPatch({ bezelTopDistance: v[0] })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Device Size: {deviceSizeFactor.toFixed(1)}x</label>
            <Slider
              min={0.5}
              max={1.5}
              step={0.1}
              value={[deviceSizeFactor]}
              onValueChange={(v) => onPatch({ deviceSizeFactor: Number(v[0]) })}
            />
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}



