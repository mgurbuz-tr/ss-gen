"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import localforage from "localforage";

export const PERSIST_KEY = "app-screenshot-store";
import { defaultConfigs, canvasDimensions, detectDeviceType } from "@/lib/constants";
import { defaultImage } from "@/lib/deafultImage";

export type DeviceType = keyof typeof defaultConfigs;

export type RichTextItem = {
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

export type OverlayItem = {
  id: string;
  url: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

export type ScreenConfig = {
  deviceType: DeviceType;
  marketingMessage: string;
  texts?: RichTextItem[];
  uploadedImage: string | null;
  overlays?: OverlayItem[];
  textColor: string;
  backgroundColor: string;
  backgroundFillMode?: "solid" | "gradient";
  backgroundGradient?: { startColor: string; endColor: string; angleDeg: number };
  bezelWidth: number;
  bezelColor: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  textTopDistance: number;
  bezelTopDistance: number;
  deviceSizeFactor: number;
  borderRadius: number;
};

type OpenPanels = {
  device: boolean;
  marketing: boolean;
  upload: boolean;
  overlays: boolean;
  deviceSettings: boolean;
  backgroundSettings: boolean;
};

type AppState = {
  screens: ScreenConfig[];
  activeIndex: number;
  uploadedImages: { url: string; deviceType: 'phone' | 'tablet'; detectedDevice: DeviceType; fileName?: string }[];
  openPanels: OpenPanels;
  previewDeviceType: 'phone' | 'tablet';
  isProcessingBulk: boolean;
  resetAll: () => void;
  initialize: (deviceType: DeviceType) => void;
  setActiveIndex: (index: number) => void;
  addScreen: () => void;
  removeActiveScreen: () => void;
  updateActiveScreen: (patch: Partial<ScreenConfig>) => void;
  selectDevice: (newDevice: DeviceType) => void;
  setOpenPanels: (next: OpenPanels) => void;
  setPreviewDeviceType: (deviceType: 'phone' | 'tablet') => void;
  setIsProcessingBulk: (isProcessing: boolean) => void;
  applyUploadedImageForCategory: (imageUrl: string, detectedDevice?: DeviceType, fileName?: string) => void;
  // Uploads
  handleImageUpload: (imageUrl: string, detectedDevice?: DeviceType, fileName?: string) => void;
  handleBulkImageUpload: (images: Array<{url: string, detectedDevice?: DeviceType, fileName?: string}>) => Promise<void>;
  // Texts
  addTextItem: () => void;
  removeTextItem: (id: string) => void;
  updateTextItem: (id: string, patch: Partial<RichTextItem>) => void;
  // Overlays
  addOverlaysFromFiles: (files: FileList | null) => void;
  removeOverlayItem: (id: string) => void;
  updateOverlayItem: (id: string, patch: Partial<OverlayItem>) => void;
  // Settings
  patchSettings: (patch: Partial<ScreenConfig>) => void;
  // Logical grouping helpers
  getLogicalGroupId: (screenIndex: number) => string;
  getLogicalGroupScreens: (referenceIndex: number) => number[];
};

function createInitialScreen(deviceType: DeviceType): ScreenConfig {
  const cfg = defaultConfigs[deviceType];
  return {
    deviceType,
    marketingMessage: "Best app ever!",
    texts: [
      {
        id: "initial-text",
        content: "Best app ever!",
        top: cfg.textTopDistance,
      },
    ],
    uploadedImage: defaultImage,
    textColor: cfg.textColor,
    backgroundColor: cfg.backgroundColor,
    backgroundFillMode: "gradient",
    backgroundGradient: { startColor: "#354346", endColor: "#a2fbf5", angleDeg: 0 },
    bezelWidth: cfg.bezelWidth,
    bezelColor: cfg.bezelColor,
    fontFamily: cfg.fontFamily,
    fontSize: cfg.fontSize,
    fontWeight: String(cfg.fontWeight),
    textTopDistance: cfg.textTopDistance,
    bezelTopDistance: cfg.bezelTopDistance,
    deviceSizeFactor: cfg.deviceSizeFactor,
    borderRadius: cfg.borderRadius,
  };
}

export const useAppStore = create<AppState>()(persist<AppState>((set, get) => ({
  screens: [createInitialScreen("iphone16promax")],
  activeIndex: 0,
  uploadedImages: [],
  previewDeviceType: 'phone',
  isProcessingBulk: false,
  openPanels: { device: false, marketing: true, upload: true, overlays: false, deviceSettings: false, backgroundSettings: false },

  resetAll: () => {
    set({
      screens: [createInitialScreen("iphone16promax")],
      activeIndex: 0,
      uploadedImages: [],
      previewDeviceType: 'phone',
      isProcessingBulk: false,
      openPanels: { device: false, marketing: true, upload: true, overlays: false, deviceSettings: false, backgroundSettings: false },
    });
  },

  initialize: (deviceType) => {
    set({ screens: [createInitialScreen(deviceType)], activeIndex: 0, uploadedImages: [] });
  },

  setActiveIndex: (index) => set({ activeIndex: index }),

  addScreen: () => {
    const { screens, activeIndex } = get();
    const base = screens[activeIndex] || screens[0];
    const clone: ScreenConfig = { ...base };
    set({ screens: [...screens, clone], activeIndex: screens.length });
  },

  removeActiveScreen: () => {
    const { screens, activeIndex } = get();
    if (screens.length <= 1) return;
    const next = screens.filter((_, i) => i !== activeIndex);
    set({ screens: next, activeIndex: Math.max(0, activeIndex - 1) });
  },

  updateActiveScreen: (patch) => {
    const { screens, activeIndex } = get();

    // Eş cihazı (aynı sıra numarasındaki diğer kategori) bul
    const groupScreens = get().getLogicalGroupScreens(activeIndex);
    const pairedIndex = groupScreens.find((idx) => idx !== activeIndex);

    const next = screens.map((s, i) => {
      if (i === activeIndex) {
        return { ...s, ...patch };
      }

      if (typeof pairedIndex === 'number' && i === pairedIndex) {
        // Cihaza özgü alanları eşitlerken dışarıda bırak
        const { deviceType, bezelWidth, fontSize, textTopDistance, bezelTopDistance,
                deviceSizeFactor, borderRadius, uploadedImage, ...syncableProps } = patch as Partial<ScreenConfig>;
        return { ...s, ...syncableProps };
      }

      return s;
    });

    set({ screens: next });
  },

  // Helper function: Returns a screen's logical group ID (index-based pairing)
  getLogicalGroupId: (screenIndex: number): string => {
    const { screens } = get();
    const phoneIndices = screens
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => String(s.deviceType).startsWith('iphone'))
      .map(({ i }) => i);
    const tabletIndices = screens
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => !String(s.deviceType).startsWith('iphone'))
      .map(({ i }) => i);

    const isPhone = String(screens[screenIndex]?.deviceType || '').startsWith('iphone');
    const position = (isPhone ? phoneIndices : tabletIndices).indexOf(screenIndex);
    if (position < 0) return `single-${screenIndex}`;
    return `pair-${position}`; // Aynı sıradaki telefon/tablet eşleştirmesi
  },

  // Helper function: Returns all screens in the same logical group (index-based pairing)
  getLogicalGroupScreens: (referenceIndex: number): number[] => {
    const { screens } = get();
    const isRefPhone = String(screens[referenceIndex]?.deviceType || '').startsWith('iphone');

    const phoneIndices = screens
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => String(s.deviceType).startsWith('iphone'))
      .map(({ i }) => i);
    const tabletIndices = screens
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => !String(s.deviceType).startsWith('iphone'))
      .map(({ i }) => i);

    const refList = isRefPhone ? phoneIndices : tabletIndices;
    const otherList = isRefPhone ? tabletIndices : phoneIndices;
    const position = refList.indexOf(referenceIndex);

    if (position < 0) return [referenceIndex];

    const pair = [referenceIndex];
    if (position < otherList.length) {
      pair.push(otherList[position]);
    }
    return pair;
  },

  selectDevice: (newDevice) => {
    const cfg = defaultConfigs[newDevice];
    const { screens, activeIndex } = get();
    const next = screens.map((s, i) => {
      if (i !== activeIndex) return s;
      return {
        ...s,
        deviceType: newDevice,
        bezelWidth: cfg.bezelWidth,
        fontSize: cfg.fontSize,
        textTopDistance: cfg.textTopDistance,
        bezelTopDistance: cfg.bezelTopDistance,
        deviceSizeFactor: cfg.deviceSizeFactor,
        borderRadius: cfg.borderRadius,
      };
    });
    set({ screens: next });
  },

  setOpenPanels: (next) => set({ openPanels: next }),

  setPreviewDeviceType: (deviceType) => set({ previewDeviceType: deviceType }),

  setIsProcessingBulk: (isProcessing) => set({ isProcessingBulk: isProcessing }),

  // Belirli kategori (phone/tablet) için, mevcut grup içinde sadece o ekrana görsel uygular
  applyUploadedImageForCategory: (imageUrl, detectedDevice, fileName) => {
    const { screens, activeIndex, uploadedImages } = get();
    const deviceCategory: 'phone' | 'tablet' = detectedDevice
      ? (String(detectedDevice).startsWith('iphone') ? 'phone' : 'tablet')
      : 'phone';
    const finalDetectedDevice: DeviceType = detectedDevice || 'iphone16promax';

    // uploadedImages listesine ekle (varsa ekleme)
    const exists = uploadedImages.some((u) => u.url === imageUrl);
    const newUploadedImages = exists
      ? uploadedImages
      : [{ url: imageUrl, deviceType: deviceCategory, detectedDevice: finalDetectedDevice, fileName }, ...uploadedImages];

    // Aktif grubun ekranlarını bul
    const group = get().getLogicalGroupScreens(activeIndex);
    // Hedef index: grupta kategori eşleşen ekran
    let targetIndex = group.find((idx) => {
      const isPhone = String(screens[idx]?.deviceType || '').startsWith('iphone');
      return (deviceCategory === 'phone') === isPhone;
    });

    // Eğer grupta uygun ekran yoksa ve aktif ekran uygun kategoriyse onu kullan
    if (typeof targetIndex !== 'number') {
      const activeIsPhone = String(screens[activeIndex]?.deviceType || '').startsWith('iphone');
      if ((deviceCategory === 'phone') === activeIsPhone) {
        targetIndex = activeIndex;
      }
    }

    // Uygun bir hedef bulunamadıysa, sadece uploadedImages'ı güncelle
    if (typeof targetIndex !== 'number') {
      set({ uploadedImages: newUploadedImages });
      return;
    }

    // Hedef ekranı güncelle (sadece hedefte cihaz ve görsel, eş ekranda değişiklik yok)
    const cfg = defaultConfigs[finalDetectedDevice];
    const nextScreens = screens.map((s, i) => {
      if (i !== targetIndex) return s;
      return {
        ...s,
        deviceType: finalDetectedDevice,
        uploadedImage: imageUrl,
        bezelWidth: cfg.bezelWidth,
        fontSize: cfg.fontSize,
        textTopDistance: cfg.textTopDistance,
        bezelTopDistance: cfg.bezelTopDistance,
        deviceSizeFactor: cfg.deviceSizeFactor,
        borderRadius: cfg.borderRadius,
      };
    });

    set({ screens: nextScreens, uploadedImages: newUploadedImages });
  },

  handleImageUpload: (imageUrl, detectedDevice, fileName) => {
    // Tek bir kategoriye uygula: mevcut grup içinde uygun ekrana görsel ata
    get().applyUploadedImageForCategory(imageUrl, detectedDevice, fileName);
  },

  handleBulkImageUpload: async (images) => {
    set({ isProcessingBulk: true });
    
    try {
      const { screens, activeIndex, uploadedImages } = get();
      const newUploadedImages = [...uploadedImages];
      const newScreens = [...screens];
    
    // Create new screen for each image
    for (let index = 0; index < images.length; index++) {
      const imageData = images[index];
      
      // Short delay to show progress
      if (index > 0) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      // Device category'sini belirle
      const deviceCategory = imageData.detectedDevice ? 
        (imageData.detectedDevice.startsWith('iphone') ? 'phone' : 'tablet') as 'phone' | 'tablet' : 'phone';
      const finalDetectedDevice = imageData.detectedDevice || 'iphone16promax';
      
      // Add to uploaded images
      const existingIndex = newUploadedImages.findIndex(img => img.url === imageData.url);
      if (existingIndex < 0) {
        newUploadedImages.unshift({ 
          url: imageData.url, 
          deviceType: deviceCategory, 
          detectedDevice: finalDetectedDevice,
          fileName: imageData.fileName 
        });
      }
      
      if (index === 0) {
        // Update current active screen for first image
        newScreens[activeIndex] = {
          ...newScreens[activeIndex],
          uploadedImage: imageData.url,
          deviceType: finalDetectedDevice
        };
        
        // Update device configuration
        const cfg = defaultConfigs[finalDetectedDevice];
        newScreens[activeIndex] = {
          ...newScreens[activeIndex],
          bezelWidth: cfg.bezelWidth,
          fontSize: cfg.fontSize,
          textTopDistance: cfg.textTopDistance,
          bezelTopDistance: cfg.bezelTopDistance,
          deviceSizeFactor: cfg.deviceSizeFactor,
          borderRadius: cfg.borderRadius,
        };
      } else {
        // Create new screens for other images
        const baseScreen = newScreens[activeIndex];
        const cfg = defaultConfigs[finalDetectedDevice];
        
        const newScreen: ScreenConfig = {
          ...baseScreen,
          uploadedImage: imageData.url,
          deviceType: finalDetectedDevice,
          bezelWidth: cfg.bezelWidth,
          fontSize: cfg.fontSize,
          textTopDistance: cfg.textTopDistance,
          bezelTopDistance: cfg.bezelTopDistance,
          deviceSizeFactor: cfg.deviceSizeFactor,
          borderRadius: cfg.borderRadius,
        };
        
        newScreens.push(newScreen);
      }
    }
      
      set({ 
        screens: newScreens, 
        uploadedImages: newUploadedImages 
      });
    } finally {
      set({ isProcessingBulk: false });
    }
  },

  addTextItem: () => {
    const { screens, activeIndex } = get();
    const s = screens[activeIndex];
    const newItem: RichTextItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      content: "New text",
      top: s.textTopDistance,
    };
    const next = screens.map((sc, i) => (i === activeIndex ? { ...sc, texts: [...(sc.texts || []), newItem] } : sc));
    set({ screens: next });
  },

  removeTextItem: (id) => {
    const { screens, activeIndex } = get();
    const list = (screens[activeIndex].texts || []).filter((t) => t.id !== id);
    const next = screens.map((sc, i) => (i === activeIndex ? { ...sc, texts: list } : sc));
    set({ screens: next });
  },

  updateTextItem: (id, patch) => {
    const { screens, activeIndex } = get();

    // Aktif ekrandaki text'in pozisyonunu bul
    const activeTexts = screens[activeIndex].texts || [];
    const textPos = activeTexts.findIndex((t) => t.id === id);

    const groupScreens = get().getLogicalGroupScreens(activeIndex);
    const pairedIndex = groupScreens.find((idx) => idx !== activeIndex);

    const next = screens.map((sc, i) => {
      if (i === activeIndex) {
        const updated = (sc.texts || []).map((t) => (t.id === id ? { ...t, ...patch } : t));
        return { ...sc, texts: updated };
      }

      if (typeof pairedIndex === 'number' && i === pairedIndex) {
        const otherTexts = sc.texts || [];
        // Aynı sıra numarasındaki text'i güncelle, yoksa id eşleşmesine bak
        if (textPos >= 0 && textPos < otherTexts.length) {
          const updatedByIndex = otherTexts.map((t, idx) => (idx === textPos ? { ...t, ...patch } : t));
          return { ...sc, texts: updatedByIndex };
        }
        const byIdPos = otherTexts.findIndex((t) => t.id === id);
        if (byIdPos >= 0) {
          const updatedById = otherTexts.map((t, idx) => (idx === byIdPos ? { ...t, ...patch } : t));
          return { ...sc, texts: updatedById };
        }
      }

      return sc;
    });

    set({ screens: next });
  },

  addOverlaysFromFiles: (files) => {
    if (!files || files.length === 0) return;
    const { screens, activeIndex } = get();
    const dim = canvasDimensions[screens[activeIndex].deviceType];
    const centerX = Math.floor(dim.width / 2);
    const centerY = Math.floor(dim.height / 2);
    const readers: Promise<OverlayItem[]>[] = [];
    Array.from(files).forEach((file) => {
      if (file.type !== "image/png" && file.type !== "image/jpeg") return;
      readers.push(new Promise((resolve) => {
        const fr = new FileReader();
        fr.onload = () => {
          const url = String(fr.result || "");
          const item: OverlayItem = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            url,
            x: centerX,
            y: centerY,
            scale: 1,
            rotation: 0,
          };
          resolve([item]);
        };
        fr.readAsDataURL(file);
      }));
    });
    Promise.all(readers).then((lists) => {
      const flat = lists.flat();
      const { screens: scs, activeIndex: ai } = get();
      const next = scs.map((s, i) => (i === ai ? { ...s, overlays: [...(s.overlays || []), ...flat] } : s));
      set({ screens: next });
    });
  },

  removeOverlayItem: (id) => {
    const { screens, activeIndex } = get();
    const list = (screens[activeIndex].overlays || []).filter((o) => o.id !== id);
    const next = screens.map((sc, i) => (i === activeIndex ? { ...sc, overlays: list } : sc));
    set({ screens: next });
  },

  updateOverlayItem: (id, patch) => {
    const { screens, activeIndex } = get();
    const list = (screens[activeIndex].overlays || []).map((o) => (o.id === id ? { ...o, ...patch } : o));
    const next = screens.map((sc, i) => (i === activeIndex ? { ...sc, overlays: list } : sc));
    set({ screens: next });
  },

  patchSettings: (patch) => {
    // Use same logic as updateActiveScreen
    get().updateActiveScreen(patch);
  },
}), {
  name: PERSIST_KEY,
  version: 1,
  storage: createJSONStorage(() => localforage),
  skipHydration: true,
}));


