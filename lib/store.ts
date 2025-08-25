"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import localforage from "localforage";

export const PERSIST_KEY = "app-screenshot-store";
import { defaultConfigs, canvasDimensions } from "@/lib/constants";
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
  uploadedImages: string[];
  openPanels: OpenPanels;
  resetAll: () => void;
  initialize: (deviceType: DeviceType) => void;
  setActiveIndex: (index: number) => void;
  addScreen: () => void;
  removeActiveScreen: () => void;
  updateActiveScreen: (patch: Partial<ScreenConfig>) => void;
  selectDevice: (newDevice: DeviceType) => void;
  setOpenPanels: (next: OpenPanels) => void;
  // Uploads
  handleImageUpload: (imageUrl: string) => void;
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
  openPanels: { device: true, marketing: true, upload: true, overlays: false, deviceSettings: false, backgroundSettings: false },

  resetAll: () => {
    set({
      screens: [createInitialScreen("iphone16promax")],
      activeIndex: 0,
      uploadedImages: [],
      openPanels: { device: true, marketing: true, upload: true, overlays: false, deviceSettings: false, backgroundSettings: false },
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
    const next = screens.map((s, i) => (i === activeIndex ? { ...s, ...patch } : s));
    set({ screens: next });
  },

  selectDevice: (newDevice) => {
    const cfg = defaultConfigs[newDevice];
    const { screens } = get();
    const next = screens.map((s) => ({
      ...s,
      deviceType: newDevice,
      bezelWidth: cfg.bezelWidth,
      fontSize: cfg.fontSize,
      textTopDistance: cfg.textTopDistance,
      bezelTopDistance: cfg.bezelTopDistance,
      deviceSizeFactor: cfg.deviceSizeFactor,
      borderRadius: cfg.borderRadius,
      uploadedImage: s.uploadedImage ?? defaultImage,
    }));
    set({ screens: next });
  },

  setOpenPanels: (next) => set({ openPanels: next }),

  handleImageUpload: (imageUrl) => {
    const { uploadedImages } = get();
    set({ uploadedImages: uploadedImages.includes(imageUrl) ? uploadedImages : [imageUrl, ...uploadedImages] });
    get().updateActiveScreen({ uploadedImage: imageUrl });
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
    const list = (screens[activeIndex].texts || []).map((t) => (t.id === id ? { ...t, ...patch } : t));
    const next = screens.map((sc, i) => (i === activeIndex ? { ...sc, texts: list } : sc));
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
    const { screens, activeIndex } = get();
    const next = screens.map((s, i) => (i === activeIndex ? { ...s, ...patch } : s));
    set({ screens: next });
  },
}), {
  name: PERSIST_KEY,
  version: 1,
  storage: createJSONStorage(() => localforage),
  skipHydration: true,
}));


