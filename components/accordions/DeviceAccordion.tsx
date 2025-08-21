"use client";

import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { devicesIphone, devicesIpad, deviceDisplaySizes } from "@/lib/constants";
import { useAppStore } from "@/lib/store";

type DeviceType = keyof typeof devicesIphone | keyof typeof devicesIpad;

export default function DeviceAccordion() {
  const deviceType = useAppStore((s) => s.screens[s.activeIndex].deviceType as DeviceType);
  const selectDevice = useAppStore((s) => s.selectDevice);
  return (
    <AccordionItem value="device" className="bg-white rounded-md border mb-3">
      <AccordionTrigger className="px-4">Choose Device</AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Device Model</label>
            <Select value={deviceType} onValueChange={(val) => selectDevice(val as DeviceType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>iPhones</SelectLabel>
                  {Object.entries(devicesIphone).map(([key, name]) => (
                    <SelectItem key={key} value={key}>
                      {name}{deviceDisplaySizes[key as keyof typeof deviceDisplaySizes] ? ` (${deviceDisplaySizes[key as keyof typeof deviceDisplaySizes]})` : ''}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>iPads</SelectLabel>
                  {Object.entries(devicesIpad).map(([key, name]) => (
                    <SelectItem key={key} value={key}>
                      {name}{deviceDisplaySizes[key as keyof typeof deviceDisplaySizes] ? ` (${deviceDisplaySizes[key as keyof typeof deviceDisplaySizes]})` : ''}
                    </SelectItem>
                  ))}
                </SelectGroup>
                {/* Android groups removed */}
              </SelectContent>
            </Select>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}



