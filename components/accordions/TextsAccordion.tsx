"use client";

import { AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import RichTextEditor from "@/components/RichTextEditor";
import FontSelector from "@/components/FontSelector";
import { deviceDimensions } from "@/lib/constants";
import { useAppStore } from "@/lib/store";

type DeviceType = keyof typeof deviceDimensions;

type RichTextItem = {
  id: string;
  content: string;
  top: number;
  x?: number;
  align?: "left" | "center" | "right";
  rotation?: number;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
};

export default function TextsAccordion() {
  const activeScreen = useAppStore((s) => s.screens[s.activeIndex]);
  const deviceType = activeScreen.deviceType as DeviceType;
  const texts = activeScreen.texts;
  const defaultFontFamily = activeScreen.fontFamily;
  const defaultFontSize = activeScreen.fontSize;
  const defaultFontWeight = activeScreen.fontWeight;
  const defaultTextColor = activeScreen.textColor;
  const addText = useAppStore((s) => s.addTextItem);
  const removeText = useAppStore((s) => s.removeTextItem);
  const updateText = useAppStore((s) => s.updateTextItem);
  return (
    <AccordionItem value="marketing" className="bg-white rounded-md border mb-3">
      <AccordionTrigger className="px-4">Texts</AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">Use buttons to apply bold/italic to the selected text.</div>
            <Button size="sm" onClick={addText}>+ Add Text</Button>
          </div>
          {(texts || []).map((t) => (
            <div key={t.id} className="border rounded-md p-3 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Text</span>
                <Button variant="destructive" size="sm" onClick={() => removeText(t.id)}>Delete</Button>
              </div>
              <RichTextEditor
                value={t.content}
                onChange={(val) => updateText(t.id, { content: val })}
                placeholder="Enter text..."
                rightControls={(
                  <>
                    <div className="min-w-[160px]">
                      <FontSelector value={t.fontFamily ?? defaultFontFamily} onChange={(v) => updateText(t.id, { fontFamily: v })} />
                    </div>
                    <label className="text-xs text-gray-500">Size</label>
                    <Input
                      type="number"
                      value={t.fontSize ?? defaultFontSize}
                      min={12}
                      max={200}
                      onChange={(e) => updateText(t.id, { fontSize: parseInt(e.target.value || '0') || defaultFontSize })}
                      className="w-20 h-8 text-xs"
                      title="Size"
                    />
                    <label className="text-xs text-gray-500">Weight</label>
                    <Select
                      value={String(t.fontWeight ?? defaultFontWeight)}
                      onValueChange={(v) => updateText(t.id, { fontWeight: v })}
                    >
                      <SelectTrigger className="h-8 w-[88px] text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["100","200","300","400","500","600","700","800","900"].map(w => (
                          <SelectItem key={w} value={w}>{w}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      type="color"
                      value={t.color ?? defaultTextColor}
                      onChange={(e) => updateText(t.id, { color: e.target.value })}
                      className="h-8 w-10 p-0"
                      title="Color"
                    />
                  </>
                )}
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Vertical Position (px): {t.top}</label>
                <Slider
                  min={0}
                  max={deviceDimensions[deviceType].height}
                  value={[t.top]}
                  onValueChange={(v) => updateText(t.id, { top: v[0] })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Horizontal Position (px): {t.x ?? Math.floor(deviceDimensions[deviceType].width / 2)}</label>
                  <Slider
                    min={0}
                    max={deviceDimensions[deviceType].width}
                    value={[t.x ?? Math.floor(deviceDimensions[deviceType].width / 2)]}
                    onValueChange={(v) => updateText(t.id, { x: v[0] })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Alignment</label>
                  <Select
                    value={t.align || 'center'}
                    onValueChange={(v) => updateText(t.id, { align: v as "left" | "center" | "right" })}
                  >
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="left">Left</SelectItem>
                      <SelectItem value="center">Center</SelectItem>
                      <SelectItem value="right">Right</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Rotation (°): {t.rotation ?? 0}</label>
                  <Slider
                    min={-45}
                    max={45}
                    value={[t.rotation ?? 0]}
                    onValueChange={(v) => updateText(t.id, { rotation: v[0] })}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}



