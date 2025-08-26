import { useRef, useEffect, memo } from "react";
import { canvasDimensions, deviceNames } from "@/lib/constants";

type OverlayItem = {
  id: string;
  url: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

type RichTextItem = {
  id: string;
  content: string; // supports basic markdown-like: **bold**, *italic*, ***bold italic***
  top: number; // Y coordinate (top) for this text block
  x?: number; // anchor X position (defaults to center)
  align?: "left" | "center" | "right"; // horizontal alignment relative to x
  rotation?: number; // degrees
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string;
  color?: string;
};

interface ScreenshotGeneratorProps {
  screenshotImage: string | null;
  // Backward compatibility fields
  marketingMessage?: string;
  textTopDistance?: number;

  // New multi-text API
  texts?: RichTextItem[];

  deviceType: string;
  textColor: string;
  backgroundColor: string;
  backgroundFillMode?: "solid" | "gradient";
  backgroundGradient?: { startColor: string; endColor: string; angleDeg: number };
  bezelWidth: number;
  bezelColor: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  bezelTopDistance: number;
  deviceSizeFactor: number;
  borderRadius: number;
  screenshotId?: string;
  fontLoaded?: boolean;
  fontReadyTick?: number;
  overlays?: OverlayItem[];
}

const ScreenshotGenerator = ({
  screenshotImage,
  marketingMessage,
  deviceType,
  textColor = "#FFFFFF",
  backgroundColor = "#0099FF",
  backgroundFillMode = "solid",
  backgroundGradient,
  bezelWidth = 20,
  bezelColor = "#F5F5F7",
  fontFamily = "Arial, sans-serif",
  fontSize = 54,
  fontWeight = "normal",
  bezelTopDistance = 400,
  textTopDistance = 200,
  deviceSizeFactor = 1.0,
  borderRadius = 30,
  screenshotId,
  fontLoaded,
  fontReadyTick,
  texts,
  overlays,
}: ScreenshotGeneratorProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);
  const baseImageUrlRef = useRef<string | null>(null);
  const overlayImageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!screenshotImage || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dimensions =
      canvasDimensions[deviceType as keyof typeof canvasDimensions] ||
      canvasDimensions.iphone16promax;

    canvas.width = dimensions.width;
    canvas.height = dimensions.height;

    const ensureBaseImage = async () => {
      // Reuse cached base image if URL unchanged
      if (baseImageRef.current && baseImageUrlRef.current === screenshotImage) {
        return baseImageRef.current;
      }
      const img = new Image();
      const onload = new Promise<void>((resolve) => {
        img.onload = () => resolve();
      });
      img.src = screenshotImage;
      if (typeof img.decode === "function") {
        try {
          await img.decode();
        } catch {
          await onload;
        }
      } else {
        await onload;
      }
      baseImageRef.current = img;
      baseImageUrlRef.current = screenshotImage;
      return img;
    };

    const loadOverlayImages = async (items: OverlayItem[] = []) => {
      const images: { item: OverlayItem; img: HTMLImageElement }[] = [];
      const cache = overlayImageCacheRef.current;
      await Promise.all(
        items.map(async (it) => {
          let im = cache.get(it.url);
          if (!im) {
            im = new Image();
            const onload = new Promise<void>((resolve) => {
              im!.onload = () => resolve();
            });
            im.src = it.url;
            if (typeof im.decode === "function") {
              try {
                await im.decode();
              } catch {
                await onload;
              }
            } else {
              await onload;
            }
            cache.set(it.url, im);
          }
          images.push({ item: it, img: im });
        })
      );
      return images;
    };

    const drawAll = async () => {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Fill background
      if (backgroundFillMode === "gradient" && backgroundGradient) {
        const gradient = createCanvasLinearGradient(
          ctx,
          canvas.width,
          canvas.height,
          backgroundGradient.angleDeg,
          backgroundGradient.startColor,
          backgroundGradient.endColor
        );
        ctx.fillStyle = gradient;
      } else {
        ctx.fillStyle = backgroundColor;
      }
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Calculate maximum available width and height
      const maxScreenshotWidth = canvas.width * 0.85;
      const maxScreenshotHeight = canvas.height * 0.7;

      // Apply device size factor
      const scale =
        Math.min(
          maxScreenshotWidth / ((baseImageRef.current?.width || 0) + bezelWidth * 2),
          maxScreenshotHeight / ((baseImageRef.current?.height || 0) + bezelWidth * 2)
        ) * deviceSizeFactor;

      // Calculate scaled dimensions for the screenshot
      const scaledWidth = (baseImageRef.current?.width || 0) * scale;
      const scaledHeight = (baseImageRef.current?.height || 0) * scale;

      // Calculate bezel dimensions
      const totalBezelWidth = scaledWidth + bezelWidth * 2;
      const totalBezelHeight = scaledHeight + bezelWidth * 2;

      // Center the bezel horizontally
      const bezelX = (canvas.width - totalBezelWidth) / 2;

      // Set bezel Y position based on user input
      const bezelY = bezelTopDistance;

      // Draw bezel with rounded corners
      ctx.fillStyle = bezelColor;
      drawRoundedRect(
        ctx,
        bezelX,
        bezelY,
        totalBezelWidth,
        totalBezelHeight,
        borderRadius
      );

      // Calculate inner bezel area for screenshot
      const screenX = bezelX + bezelWidth;
      const screenY = bezelY + bezelWidth;
      const screenWidth = scaledWidth;
      const screenHeight = scaledHeight;
      const screenCornerRadius = Math.max(0, borderRadius - bezelWidth);

      // Save context state before clipping
      ctx.save();
      createRoundedRectPath(ctx, screenX, screenY, screenWidth, screenHeight, screenCornerRadius);
      ctx.clip();
      if (baseImageRef.current) {
        ctx.drawImage(baseImageRef.current, screenX, screenY, screenWidth, screenHeight);
      }
      ctx.restore();

      // Text rendering
      const textWidthLimit = canvas.width * 0.8;
      const defaultLineHeight = fontSize * 1.2;
      const itemsToRender: RichTextItem[] = texts || [];
      itemsToRender.forEach((item) => {
        const itemFontFamily = item.fontFamily || fontFamily;
        const itemFontSize = item.fontSize || fontSize;
        const itemFontWeight = item.fontWeight || fontWeight;
        const itemColor = item.color || textColor;
        const itemLineHeight = itemFontSize * 1.2;
        const paragraphs = item.content.split("\n");
        let currentY = item.top;
        paragraphs.forEach((paragraph) => {
          const tokens = parseRichText(paragraph);
          const lines = layoutTokensIntoLines(ctx, tokens, {
            fontFamily: itemFontFamily,
            baseFontSize: itemFontSize,
            baseFontWeight: itemFontWeight,
            maxWidth: textWidthLimit,
          });
          lines.forEach((lineTokens) => {
            drawLineTokens(ctx, lineTokens, item.x != null ? item.x : canvas.width / 2, currentY, {
              color: itemColor,
              fontFamily: itemFontFamily,
              baseFontSize: itemFontSize,
              baseFontWeight: itemFontWeight,
              align: item.align || "center",
              rotationDeg: item.rotation || 0,
            });
            currentY += itemLineHeight;
          });
          if (paragraph.trim() === "") {
            currentY += itemLineHeight;
          }
        });
      });

      // Draw overlays on top
      const overlayImages = await loadOverlayImages(overlays || []);
      overlayImages.forEach(({ item, img }) => {
        const drawWidth = img.width * item.scale;
        const drawHeight = img.height * item.scale;
        ctx.save();
        ctx.translate(item.x, item.y);
        if (item.rotation) {
          ctx.rotate((item.rotation * Math.PI) / 180);
        }
        ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
        ctx.restore();
      });

      // Copy to display canvas
      if (displayCanvasRef.current) {
        const displayCtx = displayCanvasRef.current.getContext("2d");
        if (displayCtx) {
          displayCanvasRef.current.width = canvas.width;
          displayCanvasRef.current.height = canvas.height;
          displayCtx.drawImage(canvas, 0, 0);
        }
      }
    };

    let cancelled = false;
    const start = async () => {
      await ensureBaseImage();
      if (cancelled) return;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        void drawAll();
      });
    };
    void start();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [
    screenshotImage,
    marketingMessage,
    texts,
    deviceType,
    textColor,
    backgroundColor,
    backgroundFillMode,
    backgroundGradient?.startColor,
    backgroundGradient?.endColor,
    backgroundGradient?.angleDeg,
    bezelWidth,
    bezelColor,
    fontFamily,
    fontSize,
    fontWeight,
    bezelTopDistance,
    textTopDistance,
    deviceSizeFactor,
    borderRadius,
    fontLoaded,
    fontReadyTick,
    overlays,
  ]);

  // Helper function to draw rounded rectangles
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

  const createCanvasLinearGradient = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    angleDeg: number,
    startColor: string,
    endColor: string
  ) => {
    // Convert angle so that 0° = left->right, 90° = top->bottom (CSS-like)
    const theta = (angleDeg * Math.PI) / 180;
    const vx = Math.cos(theta);
    const vy = Math.sin(theta);

    // Use center of canvas and extend to cover full rect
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

  type Token = {
    text: string;
    bold: boolean;
    italic: boolean;
  };

  const parseRichText = (input: string): Token[] => {
    // Supports ***bold italic***, **bold**, *italic*; no nesting across types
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
      // Check for ***
      if (input.startsWith("***", i)) {
        flush();
        const bothOnNow: boolean = bold && italic;
        bold = !bothOnNow;
        italic = !bothOnNow;
        i += 3;
        continue;
      }
      // Check for **
      if (input.startsWith("**", i)) {
        flush();
        bold = !bold;
        i += 2;
        continue;
      }
      // Check for *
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
    // Split tokens further by spaces to allow wrapping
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
    // Compute total width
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

  // Helper function to create a rounded rectangle path (for clipping)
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

  const handleDownload = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `app-store-screenshot-${deviceType}.png`;
    link.href = dataUrl;
    link.click();
  };

  // const handleExportConfig = async () => {
  //   // Create config object with all current settings (excluding deviceType)
  //   const configExport = {
  //     textColor,
  //     backgroundColor,
  //     bezelWidth,
  //     bezelColor,
  //     fontFamily,
  //     fontSize,
  //     fontWeight,
  //     bezelTopDistance,
  //     textTopDistance,
  //     deviceSizeFactor,
  //     borderRadius,
  //   };

  //   // Convert to JSON string
  //   const configJson = JSON.stringify(configExport, null, 2);

  //   // Copy to clipboard
  //   try {
  //     await navigator.clipboard.writeText(configJson);

  //     // Change button text temporarily to provide feedback
  //     const button = document.getElementById("export-config-btn");
  //     if (button) {
  //       const originalText = button.textContent;
  //       button.textContent = "Copied!";
  //       button.classList.remove("bg-green-600", "hover:bg-green-700");
  //       button.classList.add("bg-green-500");

  //       setTimeout(() => {
  //         button.textContent = originalText;
  //         button.classList.remove("bg-green-500");
  //         button.classList.add("bg-green-600", "hover:bg-green-700");
  //       }, 2000);
  //     }
  //   } catch (err) {
  //     console.error("Failed to copy: ", err);
  //     alert("Failed to copy configuration to clipboard");
  //   }
  // };

  return (
    <div className="mt-0 flex flex-col items-center">
      <canvas
        ref={canvasRef}
        className="hidden"
        data-screenshot-id={screenshotId}
      />

      {screenshotImage && (
        <div className="w-full">
          <canvas ref={displayCanvasRef} className="w-full h-auto max-w-full max-h-[40vh] object-contain" />
        </div>
      )}
    </div>
  );
};

export default memo(ScreenshotGenerator);
