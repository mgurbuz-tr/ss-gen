"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { exportPlatformDimensions, canvasDimensions } from "@/lib/constants";
import { useAppStore, ScreenConfig } from "@/lib/store";
import JSZip from "jszip";
import { saveAs } from "file-saver";

interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type PlatformKey = keyof typeof exportPlatformDimensions;

export default function ExportDialog({ open, onOpenChange }: ExportDialogProps) {
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformKey[]>([
    "ios-phone-69",
    "ios-ipad-13",
  ]);
  const [isExporting, setIsExporting] = useState(false);
  const [isGeneratingPreviews, setIsGeneratingPreviews] = useState(false);
  const [platformPreviews, setPlatformPreviews] = useState<Map<string, string>>(new Map());

  const screens = useAppStore((s) => s.screens);

  // Generate previews when dialog is opened
  useEffect(() => {
    if (!open || screens.length === 0) return;
    
    const generatePreviews = async () => {
      setIsGeneratingPreviews(true);
      const newPreviews = new Map<string, string>();
      
      const platforms = Object.keys(exportPlatformDimensions) as PlatformKey[];
      
      // Generate previews for all screens with category filtering
      for (let screenIndex = 0; screenIndex < screens.length; screenIndex++) {
        const screen = screens[screenIndex];
        if (!screen.uploadedImage) continue;

        // Ekranın kategorisini belirle
        const isPhone = String(screen.deviceType).startsWith("iphone");

        for (const platform of platforms) {
          // Platformun kategorisi ile eşleşmeyen ekranları atla (iOS ve Android destekli)
          const platformIsPhone = /phone/i.test(platform);
          const platformIsTablet = /(ipad|tablet)/i.test(platform);
          if (platformIsPhone && !isPhone) continue;
          if (platformIsTablet && isPhone) continue;
          try {
            const dimensions = exportPlatformDimensions[platform];
            const canvas = await renderScreenshotToCanvas(screen, dimensions);
            const previewUrl = canvas.toDataURL("image/png");
            const key = `${screenIndex}-${platform}`;
            newPreviews.set(key, previewUrl);
          } catch (error) {
            console.error(`Error generating preview for screen ${screenIndex}, platform ${platform}:`, error);
          }
        }
      }
      
      setPlatformPreviews(newPreviews);
      setIsGeneratingPreviews(false);
    };

    generatePreviews();
  }, [open, screens]);

  const handlePlatformToggle = (platform: PlatformKey) => {
    setSelectedPlatforms((prev) =>
      prev.includes(platform)
        ? prev.filter((p) => p !== platform)
        : [...prev, platform]
    );
  };

  const renderScreenshotToCanvas = async (
    screen: ScreenConfig,
    targetDimensions: { width: number; height: number }
  ): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context not available");

    // Canvas boyutunu target platform boyutuna ayarla
    canvas.width = targetDimensions.width;
    canvas.height = targetDimensions.height;

    // Keep device's original dimensions - no scaling
    const deviceDimensions = canvasDimensions[screen.deviceType];
    
    // Calculate offset to center device on canvas
    const offsetX = (targetDimensions.width - deviceDimensions.width) / 2;
    const offsetY = (targetDimensions.height - deviceDimensions.height) / 2;

    // Fill entire canvas background first
    if (screen.backgroundFillMode === "gradient" && screen.backgroundGradient) {
      const gradient = createCanvasLinearGradient(
        ctx,
        targetDimensions.width,
        targetDimensions.height,
        screen.backgroundGradient.angleDeg,
        screen.backgroundGradient.startColor,
        screen.backgroundGradient.endColor
      );
      ctx.fillStyle = gradient;
    } else {
      ctx.fillStyle = screen.backgroundColor;
    }
    ctx.fillRect(0, 0, targetDimensions.width, targetDimensions.height);

    // Now draw device mockup in original size
    ctx.save();
    ctx.translate(offsetX, offsetY);

    // Load and draw screenshot image - orijinal boyutlarda
    if (screen.uploadedImage) {
      try {
        const img = await loadImage(screen.uploadedImage);
        
        // Calculate maximum available width and height - use device dimensions
        const maxScreenshotWidth = deviceDimensions.width * 0.85;
        const maxScreenshotHeight = deviceDimensions.height * 0.7;

        // Apply device size factor
        const imageScale =
          Math.min(
            maxScreenshotWidth / (img.width + screen.bezelWidth * 2),
            maxScreenshotHeight / (img.height + screen.bezelWidth * 2)
          ) * screen.deviceSizeFactor;

        // Calculate scaled dimensions for the screenshot
        const scaledImgWidth = img.width * imageScale;
        const scaledImgHeight = img.height * imageScale;

        // Calculate bezel dimensions
        const totalBezelWidth = scaledImgWidth + screen.bezelWidth * 2;
        const totalBezelHeight = scaledImgHeight + screen.bezelWidth * 2;

        // Center the bezel horizontally - in device coordinates
        const bezelX = (deviceDimensions.width - totalBezelWidth) / 2;
        const bezelY = screen.bezelTopDistance;

        // Draw bezel with rounded corners
        ctx.fillStyle = screen.bezelColor;
        drawRoundedRect(
          ctx,
          bezelX,
          bezelY,
          totalBezelWidth,
          totalBezelHeight,
          screen.borderRadius
        );

        // Calculate inner bezel area for screenshot
        const screenX = bezelX + screen.bezelWidth;
        const screenY = bezelY + screen.bezelWidth;
        const screenWidth = scaledImgWidth;
        const screenHeight = scaledImgHeight;
        const screenCornerRadius = Math.max(0, screen.borderRadius - screen.bezelWidth);

        // Save context state before clipping
        ctx.save();
        createRoundedRectPath(ctx, screenX, screenY, screenWidth, screenHeight, screenCornerRadius);
        ctx.clip();
        ctx.drawImage(img, screenX, screenY, screenWidth, screenHeight);
        ctx.restore();
      } catch (error) {
        console.error("Error loading screenshot image:", error);
      }
    }

    // Render texts - use device coordinates
    if (screen.texts) {
      const textWidthLimit = deviceDimensions.width * 0.8;
      screen.texts.forEach((textItem) => {
        const itemFontFamily = textItem.fontFamily || screen.fontFamily;
        const itemFontSize = textItem.fontSize || screen.fontSize;
        const itemFontWeight = textItem.fontWeight || screen.fontWeight;
        const itemColor = textItem.color || screen.textColor;
        const itemLineHeight = itemFontSize * 1.2;

        const paragraphs = textItem.content.split("\n");
        let currentY = textItem.top;

        paragraphs.forEach((paragraph) => {
          const tokens = parseRichText(paragraph);
          const lines = layoutTokensIntoLines(ctx, tokens, {
            fontFamily: itemFontFamily,
            baseFontSize: itemFontSize,
            baseFontWeight: itemFontWeight,
            maxWidth: textWidthLimit,
          });

          lines.forEach((lineTokens) => {
            drawLineTokens(ctx, lineTokens, textItem.x != null ? textItem.x : deviceDimensions.width / 2, currentY, {
              color: itemColor,
              fontFamily: itemFontFamily,
              baseFontSize: itemFontSize,
              baseFontWeight: itemFontWeight,
              align: textItem.align || "center",
              rotationDeg: textItem.rotation || 0,
            });
            currentY += itemLineHeight;
          });

          if (paragraph.trim() === "") {
            currentY += itemLineHeight;
          }
        });
      });
    }

    // Draw overlays
    if (screen.overlays) {
      for (const overlay of screen.overlays) {
        try {
          const img = await loadImage(overlay.url);
          const drawWidth = img.width * overlay.scale;
          const drawHeight = img.height * overlay.scale;
          
          ctx.save();
          ctx.translate(overlay.x, overlay.y);
          if (overlay.rotation) {
            ctx.rotate((overlay.rotation * Math.PI) / 180);
          }
          ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
          ctx.restore();
        } catch (error) {
          console.error("Error loading overlay image:", error);
        }
      }
    }

    // Close device translate context
    ctx.restore();
    
    return canvas;
  };

  const handleExport = async () => {
    if (selectedPlatforms.length === 0) return;
    
    setIsExporting(true);
    
    try {
      const zip = new JSZip();

      for (const screen of screens) {
        if (!screen.uploadedImage) continue;

        const isPhone = String(screen.deviceType).startsWith("iphone");

        for (const platform of selectedPlatforms) {
          const platformIsPhone = /phone/i.test(platform);
          const platformIsTablet = /(ipad|tablet)/i.test(platform);
          if (platformIsPhone && !isPhone) continue;
          if (platformIsTablet && isPhone) continue;
          // Use cached image
          let imageData: string;
          const screenIndex = screens.indexOf(screen);
          const cacheKey = `${screenIndex}-${platform}`;
          
          if (platformPreviews.has(cacheKey)) {
            // Cache'den al
            const cachedUrl = platformPreviews.get(cacheKey)!;
            imageData = cachedUrl.split(",")[1];
          } else {
            // Regenerate (fallback)
            const dimensions = exportPlatformDimensions[platform];
            const canvas = await renderScreenshotToCanvas(screen, dimensions);
            imageData = canvas.toDataURL("image/png").split(",")[1];
          }
          
          const platformName = platform.replace(/-/g, "_");
          const fileName = `screenshot_${screenIndex + 1}_${platformName}.png`;

          // Klasör ismini platforma göre belirle
          let folderName = "misc";
          if (/^ios-phone/i.test(platform)) folderName = "ios";
          else if (/^ios-ipad/i.test(platform)) folderName = "ipad";
          else if (/^android-phone/i.test(platform)) folderName = "android-phone";
          else if (/^android-tablet/i.test(platform)) folderName = "android-tablet";

          // İlgili klasöre ekle
          zip.folder(folderName)?.file(fileName, imageData, { base64: true });
        }
      }

      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, "app-screenshots-multi-platform.zip");
      onOpenChange(false);
    } catch (error) {
      console.error("Export error:", error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[88vw] max-w-5xl h-[85vh] p-0 overflow-hidden">
        <div className="flex h-full flex-col">
          <DialogHeader className="px-6 pt-6 pb-3 border-b">
            <DialogTitle>Platform Export Options</DialogTitle>
            <p className="text-sm text-gray-600 mt-1">
              Which platforms would you like to export for?
            </p>
          </DialogHeader>

          <div className="flex-1 min-h-0 px-6 py-4 max-h-[70vh] overflow-y-auto">
            {isGeneratingPreviews && (
              <div className="flex items-center justify-center py-8 min-h-[400px]">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-2"></div>
                  <p className="text-sm text-gray-500">Generating previews...</p>
                </div>
              </div>
            )}

            {!isGeneratingPreviews && (
              <div className="space-y-6 max-w-[50vw] max-h-[400px]">
                {(Object.keys(exportPlatformDimensions) as PlatformKey[]).map((platform) => {
                  const info = exportPlatformDimensions[platform];
                  
                  return (
                    <div key={platform} className="border rounded-lg p-4 space-y-4">
                      <div className="flex items-center space-x-3">
                        <Checkbox
                          id={platform}
                          checked={selectedPlatforms.includes(platform)}
                          onCheckedChange={() => handlePlatformToggle(platform)}
                        />
                        <div className="flex-1">
                          <label htmlFor={platform} className="text-lg font-medium cursor-pointer">
                            {info.name}
                          </label>
                          <p className="text-sm text-gray-500">
                            Boyut: {info.width}px x {info.height}px
                          </p>
                        </div>
                      </div>
                      
                      {/* Previews for screens */}
                      <div className="overflow-x-auto">
                        {/* min width to ensure horizontal scroll appears when cramped */}
                        <div className="flex gap-4 py-2 min-w-[720px]">
                          {screens.map((screen, screenIndex) => {
                            if (!screen.uploadedImage) return null;
                            const isPhone = String(screen.deviceType).startsWith("iphone");
                            const platformIsPhone = /phone/i.test(platform);
                            const platformIsTablet = /(ipad|tablet)/i.test(platform);
                            if (platformIsPhone && !isPhone) return null;
                            if (platformIsTablet && isPhone) return null;
                            
                            const cacheKey = `${screenIndex}-${platform}`;
                            const previewUrl = platformPreviews.get(cacheKey);
                            
                            return (
                              <div key={`${platform}-${screenIndex}`} className="shrink-0 flex-none">
                                <div className="text-xs text-gray-500 mb-2 text-center">
                                  Screen {screenIndex + 1}
                                </div>
                                {previewUrl ? (
                                  <div className="w-48 h-auto bg-gray-100 rounded-md overflow-hidden border">
                                    <img 
                                      src={previewUrl} 
                                      alt={`${info.name} - Screen ${screenIndex + 1}`}
                                      className="w-full h-auto object-contain max-h-64"
                                    />
                                  </div>
                                ) : (
                                  <div className="w-48 h-64 bg-gray-100 rounded-md flex items-center justify-center border">
                                    <p className="text-xs text-gray-400">No preview</p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter className="px-6 py-4 border-t bg-white shrink-0 text-center justify-center">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isExporting || isGeneratingPreviews}>
              Cancel
            </Button>
            <Button 
              onClick={handleExport} 
              disabled={selectedPlatforms.length === 0 || isExporting || isGeneratingPreviews}
              className="bg-black text-white hover:bg-gray-800"
            >
              {isExporting ? "Exporting..." : 
               isGeneratingPreviews ? "Preparing Previews..." :
               `Download ZIP (${selectedPlatforms.length} Platforms)`}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Helper functions (copied from ScreenshotGenerator)
const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
};

const createCanvasLinearGradient = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  angleDeg: number,
  startColor: string,
  endColor: string
) => {
  const theta = (angleDeg * Math.PI) / 180;
  const vx = Math.cos(theta);
  const vy = Math.sin(theta);
  const cx = width / 2;
  const cy = height / 2;
  const halfDiag = Math.hypot(width, height) / 2;
  const x0 = cx - vx * halfDiag;
  const y0 = cy - vy * halfDiag;
  const x1 = cx + vx * halfDiag;
  const y1 = cy + vy * halfDiag;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, startColor);
  g.addColorStop(1, endColor);
  return g;
};

const drawRoundedRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
  ctx.fill();
};

const createRoundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.arcTo(x + width, y, x + width, y + radius, radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
  ctx.lineTo(x + radius, y + height);
  ctx.arcTo(x, y + height, x, y + height - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
};

type Token = {
  text: string;
  bold: boolean;
  italic: boolean;
};

const parseRichText = (input: string): Token[] => {
  const tokens: Token[] = [];
  let i = 0;
  let bold = false;
  let italic = false;
  let buffer = "";

  const flush = () => {
    if (buffer.length > 0) {
      tokens.push({ text: buffer, bold, italic });
      buffer = "";
    }
  };

  while (i < input.length) {
    if (input.startsWith("***", i)) {
      flush();
      const bothOnNow: boolean = bold && italic;
      bold = !bothOnNow;
      italic = !bothOnNow;
      i += 3;
      continue;
    }
    if (input.startsWith("**", i)) {
      flush();
      bold = !bold;
      i += 2;
      continue;
    }
    if (input[i] === "*") {
      flush();
      italic = !italic;
      i += 1;
      continue;
    }
    buffer += input[i];
    i += 1;
  }
  flush();
  return tokens;
};

type LayoutOptions = {
  fontFamily: string;
  baseFontSize: number;
  baseFontWeight: string;
  maxWidth: number;
};

const getFontString = (
  bold: boolean,
  italic: boolean,
  baseFontSize: number,
  baseFontWeight: string,
  fontFamily: string
) => {
  const weight = bold ? "700" : baseFontWeight || "400";
  const style = italic ? "italic" : "normal";
  return `${style} ${weight} ${baseFontSize}px ${fontFamily}`;
};

const measureToken = (
  ctx: CanvasRenderingContext2D,
  token: Token,
  opts: LayoutOptions
) => {
  ctx.font = getFontString(
    token.bold,
    token.italic,
    opts.baseFontSize,
    opts.baseFontWeight,
    opts.fontFamily
  );
  return ctx.measureText(token.text).width;
};

const layoutTokensIntoLines = (
  ctx: CanvasRenderingContext2D,
  tokens: Token[],
  opts: LayoutOptions
): Token[][] => {
  const wordTokens: Token[] = [];
  tokens.forEach((t) => {
    const parts = t.text.split(/(\s+)/);
    parts.forEach((p) => {
      if (p.length === 0) return;
      wordTokens.push({ text: p, bold: t.bold, italic: t.italic });
    });
  });

  const lines: Token[][] = [];
  let currentLine: Token[] = [];
  let currentWidth = 0;

  const pushLine = () => {
    if (currentLine.length > 0) {
      lines.push(currentLine);
      currentLine = [];
      currentWidth = 0;
    }
  };

  for (const wt of wordTokens) {
    const tokenWidth = measureToken(ctx, wt, opts);
    if (wt.text === "\n") {
      pushLine();
      continue;
    }
    if (currentWidth + tokenWidth > opts.maxWidth && currentLine.length > 0) {
      pushLine();
    }
    currentLine.push(wt);
    currentWidth += tokenWidth;
  }
  pushLine();
  return lines;
};

type DrawOptions = {
  color: string;
  fontFamily: string;
  baseFontSize: number;
  baseFontWeight: string;
  align: "left" | "center" | "right";
  rotationDeg: number;
};

const drawLineTokens = (
  ctx: CanvasRenderingContext2D,
  lineTokens: Token[],
  anchorX: number,
  y: number,
  opts: DrawOptions
) => {
  let total = 0;
  lineTokens.forEach((t) => {
    ctx.font = getFontString(
      t.bold,
      t.italic,
      opts.baseFontSize,
      opts.baseFontWeight,
      opts.fontFamily
    );
    total += ctx.measureText(t.text).width;
  });

  let localStartX = 0;
  if (opts.align === "center") localStartX = -total / 2;
  else if (opts.align === "right") localStartX = -total;
  else localStartX = 0;

  ctx.save();
  ctx.translate(anchorX, y);
  const rad = (opts.rotationDeg * Math.PI) / 180;
  if (rad !== 0) ctx.rotate(rad);

  let x = localStartX;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = opts.color;
  lineTokens.forEach((t) => {
    ctx.font = getFontString(
      t.bold,
      t.italic,
      opts.baseFontSize,
      opts.baseFontWeight,
      opts.fontFamily
    );
    ctx.fillText(t.text, x, 0);
    x += ctx.measureText(t.text).width;
  });

  ctx.restore();
};
