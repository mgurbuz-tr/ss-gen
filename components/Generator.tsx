"use client";

import { useState, useEffect, Suspense, useRef } from "react";
import debounce from "lodash/debounce";
import ScreenshotGenerator from "@/components/ScreenshotGenerator";
import { loadFont } from "@/lib/useFontLoader";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

// no-op
import { logEvent } from "@/lib/firebase";

import TextsAccordion from "@/components/accordions/TextsAccordion";
import UploadAccordion from "@/components/accordions/UploadAccordion";
import OverlaysAccordion from "@/components/accordions/OverlaysAccordion";
import DeviceSettingsAccordion from "@/components/accordions/DeviceSettingsAccordion";
import BackgroundSettingsAccordion from "@/components/accordions/BackgroundSettingsAccordion";
import { useAppStore, DeviceType, PERSIST_KEY } from "@/lib/store";
import localforage from "localforage";
import { defaultConfigs } from "@/lib/constants";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import ExportDialog from "@/components/ExportDialog";

export default function AppScreenshotGenerator() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen p-4 flex items-center justify-center">
          Loading...
        </div>
      }
    >
      <AppScreenshotGeneratorContent />
    </Suspense>
  );
}

// Types moved to store

function AppScreenshotGeneratorContent() {
  const [fontLoaded, setFontLoaded] = useState(false);
  const [fontReadyTick, setFontReadyTick] = useState(0);
  const [showResumeDialog, setShowResumeDialog] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const screens = useAppStore((s) => s.screens);
  const activeIndex = useAppStore((s) => s.activeIndex);
  const setActiveIndex = useAppStore((s) => s.setActiveIndex);
  const activeScreen = useAppStore((s) => s.screens[s.activeIndex]);
  const addScreen = useAppStore((s) => s.addScreen);
  const removeActiveScreen = useAppStore((s) => s.removeActiveScreen);
  const resetAll = useAppStore((s) => s.resetAll);
  const getLogicalGroupScreens = useAppStore((s) => s.getLogicalGroupScreens);
  const isProcessingBulk = useAppStore((s) => s.isProcessingBulk);

  // Collapsible panel states (from store)
  const openPanels = useAppStore((s) => s.openPanels);
  const setOpenPanels = useAppStore((s) => s.setOpenPanels);
  const panelKeys = ["marketing", "upload", "overlays", "deviceSettings", "backgroundSettings"] as const;
  const accordionValues = panelKeys.filter((k) => openPanels[k]);
  const handleAccordionChange = (values: string[]) => {
    const next = { ...openPanels } as typeof openPanels;
    panelKeys.forEach((k) => {
      // @ts-ignore
      next[k] = values.includes(k);
    });
    setOpenPanels(next);
  };

  useEffect(() => {
    logEvent("page_view", {
      page_title: "App Screenshot Generator Homepage",
    });
  }, []);

  // Helper: Check if persisted state is still the pristine initial state
  const isDefaultPersistedState = (st: any) => {
    try {
      if (!st) return true;
      if (st.activeIndex !== 0) return false;
      if (Array.isArray(st.uploadedImages) && st.uploadedImages.length > 0) return false;
      const defaultPanels = { device: true, marketing: true, upload: true, overlays: false, deviceSettings: false, backgroundSettings: false };
      if (JSON.stringify(st.openPanels || {}) !== JSON.stringify(defaultPanels)) return false;
      const screens = st.screens || [];
      if (!Array.isArray(screens) || screens.length !== 1) return false;
      const s0 = screens[0] || {};
      const cfg = defaultConfigs['iphone16promax'];
      // device and basic fields
      if (s0.deviceType !== 'iphone16promax') return false;
      if (s0.marketingMessage !== 'Best app ever!') return false;
      // texts
      const texts = Array.isArray(s0.texts) ? s0.texts : [];
      if (texts.length !== 1) return false;
      if (texts[0]?.content !== 'Best app ever!') return false;
      if (texts[0]?.top !== cfg.textTopDistance) return false;
      // style-related defaults
      if (s0.textColor !== cfg.textColor) return false;
      if (s0.backgroundColor !== cfg.backgroundColor) return false;
      if ((s0.backgroundFillMode || 'gradient') !== 'gradient') return false;
      if (s0.bezelWidth !== cfg.bezelWidth) return false;
      if (s0.bezelColor !== cfg.bezelColor) return false;
      if (s0.fontFamily !== cfg.fontFamily) return false;
      if (s0.fontSize !== cfg.fontSize) return false;
      if (String(s0.fontWeight) !== String(cfg.fontWeight)) return false;
      if (s0.textTopDistance !== cfg.textTopDistance) return false;
      if (s0.bezelTopDistance !== cfg.bezelTopDistance) return false;
      if (s0.deviceSizeFactor !== cfg.deviceSizeFactor) return false;
      if (s0.borderRadius !== cfg.borderRadius) return false;
      // overlays absent
      if (Array.isArray(s0.overlays) && s0.overlays.length > 0) return false;
      return true;
    } catch {
      return false;
    }
  };

  // On first mount, check if there is a persisted state and if it's modified
  useEffect(() => {
    // one-time suppression if user just chose Start over
    if (typeof window !== 'undefined' && window.sessionStorage.getItem('suppressResumeDialog') === '1') {
      window.sessionStorage.removeItem('suppressResumeDialog');
      return;
    }
    let cancelled = false;
    localforage.getItem(PERSIST_KEY).then((raw: any) => {
      if (cancelled) return;
      let st: any = raw?.state;
      // Some drivers may store stringified JSON
      if (typeof raw === 'string') {
        try { const parsed = JSON.parse(raw); st = parsed?.state; } catch {}
      }
      if (st && !isDefaultPersistedState(st)) {
        setShowResumeDialog(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Add beforeunload event listener to prompt user before leaving the page
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Standard way to show confirmation dialog
      e.preventDefault();
      // Custom message (note: most modern browsers show their own generic message instead)
      const message =
        "Are you sure you want to leave? All your configs will be gone.";
      e.returnValue = message; // For Chrome
      return message; // For other browsers
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  // Debounced/top-level patch (sliders, color pickers vs.)
  const patchSettings = useAppStore((s) => s.patchSettings);
  const debouncedActivePatchRef = useRef(
    debounce((index: number, patch: any) => {
      patchSettings(patch);
    }, 120, { leading: false, trailing: true })
  );
  useEffect(() => {
    return () => {
      debouncedActivePatchRef.current.cancel();
    };
  }, []);
  const updateActiveScreenDebounced = (patch: any) => {
    debouncedActivePatchRef.current(activeIndex, patch);
  };

  // Load active screen's font
  useEffect(() => {
    if (activeScreen?.fontFamily) {
      const mainFont = activeScreen.fontFamily
        .split(",")[0]
        .replace(/['"]/g, "")
        .trim();
      loadFont(mainFont, () => setFontLoaded(true));
    }
  }, [activeScreen?.fontFamily]);

  // Listen for webfont events for canvas redraw
  useEffect(() => {
    const handler = () => setFontReadyTick((t) => t + 1);
    window.addEventListener("webfont-active", handler as EventListener);
    return () => window.removeEventListener("webfont-active", handler as EventListener);
  }, []);

  // Removed background font preloading to load fonts lazily on interaction

  // helpers moved to store

  return (
    <>
      <AlertDialog open={showResumeDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Continue where you left off?</AlertDialogTitle>
            <AlertDialogDescription>
              We found a previous session. Do you want to continue or start over?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={async () => {
                // Start over: clear persisted storage and reset store
                try {
                  await localforage.removeItem(PERSIST_KEY);
                } catch {}
                resetAll();
                try { window.sessionStorage.setItem('suppressResumeDialog', '1'); } catch {}
                setShowResumeDialog(false);
              }}
            >
              Start over
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                // Continue: allow hydration now
                try {
                  // @ts-ignore
                  useAppStore.persist?.rehydrate?.();
                } catch {}
                setShowResumeDialog(false);
              }}
            >
              Continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
                </AlertDialog>

      <ExportDialog 
        open={showExportDialog} 
        onOpenChange={setShowExportDialog} 
      />

      {/* Ana Layout Container - Responsive Layout */}
      <div className="flex flex-col lg:flex-row gap-6 w-full relative">
        {/* Bulk Processing Overlay */}
        {isProcessingBulk && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 shadow-xl max-w-sm mx-4">
              <div className="flex flex-col items-center text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mb-4"></div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Creating Screens</h3>
                <p className="text-sm text-gray-600">
                  Please wait, creating multiple screens...
                </p>
              </div>
            </div>
          </div>
        )}
        {/* SOL TARAF - Options Panel (40% on desktop) */}
        <div className="lg:w-2/5 space-y-3 p-4">
          <Accordion type="multiple" value={accordionValues} onValueChange={handleAccordionChange}>
            <TextsAccordion />
            <UploadAccordion />
            <OverlaysAccordion />
            <BackgroundSettingsAccordion />
            <DeviceSettingsAccordion />
          </Accordion>
        </div>

        <div className="lg:w-3/5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-auto self-start p-4">
          <Card className="overflow-hidden">
            <CardHeader className="bg-background border-b p-3 sm:p-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg sm:text-xl flex items-center">
                  <svg className="h-5 w-5 sm:h-6 sm:w-6 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 616 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  Live Preview
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Button variant="outline" onClick={addScreen}>+ Add Screen</Button>
                  <Button variant={screens.length <= 1 ? "outline" : "destructive"} onClick={removeActiveScreen} disabled={screens.length <= 1}>Delete Screen</Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-3 sm:p-4 bg-gradient-to-br from-gray-50 to-gray-100 space-y-4">
              {/* Phone Screens */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base font-medium">Phone Screens</span>
                </div>
                <div className="overflow-x-auto">
                  <div className="flex gap-3 py-1 pl-1 pr-1">
                    {screens
                      .filter((s) => s.deviceType.startsWith('iphone'))
                      .map((s) => {
                        // Orijinal index'i bul
                        const originalIdx = screens.findIndex(screen => screen === s);
                        const groupScreens = getLogicalGroupScreens(originalIdx);
                        const isInActiveGroup = groupScreens.includes(activeIndex);
                        const isActive = originalIdx === activeIndex;
                        
                        return (
                          <div
                            key={`phone-screen-${originalIdx}-${s.deviceType}`}
                            onClick={() => setActiveIndex(originalIdx)}
                            className={`rounded-lg p-2 cursor-pointer shrink-0 flex-none relative ${
                              isActive 
                                ? 'ring-2 ring-indigo-500' 
                                : isInActiveGroup 
                                ? 'ring-2 ring-indigo-300' 
                                : 'ring-1 ring-gray-200'
                            }`}
                          >
                            {isInActiveGroup && !isActive && (
                              <div className="absolute -top-1 -right-1 w-3 h-3 bg-indigo-400 rounded-full flex items-center justify-center">
                                <span className="text-xs text-white">●</span>
                              </div>
                            )}
                            <ScreenshotGenerator
                              key={`${s.deviceType}-${originalIdx}`}
                              fontLoaded={fontLoaded}
                              fontReadyTick={fontReadyTick}
                              screenshotImage={s.uploadedImage}
                              marketingMessage={s.marketingMessage}
                              texts={s.texts}
                              overlays={s.overlays}
                              deviceType={s.deviceType}
                              textColor={s.textColor}
                              backgroundColor={s.backgroundColor}
                              backgroundFillMode={s.backgroundFillMode}
                              backgroundGradient={s.backgroundGradient}
                              bezelWidth={s.bezelWidth}
                              bezelColor={s.bezelColor}
                              fontFamily={s.fontFamily}
                              fontSize={s.fontSize}
                              fontWeight={s.fontWeight}
                              textTopDistance={s.textTopDistance}
                              bezelTopDistance={s.bezelTopDistance}
                              deviceSizeFactor={s.deviceSizeFactor}
                              borderRadius={s.borderRadius}
                              screenshotId={`phone-${originalIdx}`}
                            />
                          </div>
                        );
                      })}
                    {/* Show message if no phone screen */}
                    {screens.filter((s) => s.deviceType.startsWith('iphone')).length === 0 && (
                      <div className="flex items-center justify-center w-full py-4">
                        <div className="text-center text-gray-500">
                          <div className="text-3xl mb-1">Device</div>
                          <p className="text-xs">No phone screenshots uploaded yet</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Tablet Screens */}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-base font-medium">Tablet Screens</span>
                </div>
                <div className="overflow-x-auto">
                  <div className="flex gap-3 py-1 pl-1 pr-1">
                    {screens
                      .filter((s) => !s.deviceType.startsWith('iphone'))
                      .map((s) => {
                        // Orijinal index'i bul
                        const originalIdx = screens.findIndex(screen => screen === s);
                        const groupScreens = getLogicalGroupScreens(originalIdx);
                        const isInActiveGroup = groupScreens.includes(activeIndex);
                        const isActive = originalIdx === activeIndex;
                        
                        return (
                          <div
                            key={`tablet-screen-${originalIdx}-${s.deviceType}`}
                            onClick={() => setActiveIndex(originalIdx)}
                            className={`rounded-lg p-2 cursor-pointer shrink-0 flex-none relative ${
                              isActive 
                                ? 'ring-2 ring-indigo-500' 
                                : isInActiveGroup 
                                ? 'ring-2 ring-indigo-300' 
                                : 'ring-1 ring-gray-200'
                            }`}
                          >
                            {isInActiveGroup && !isActive && (
                              <div className="absolute -top-1 -right-1 w-3 h-3 bg-indigo-400 rounded-full flex items-center justify-center">
                                <span className="text-xs text-white">●</span>
                              </div>
                            )}
                            <ScreenshotGenerator
                              key={`${s.deviceType}-${originalIdx}`}
                              fontLoaded={fontLoaded}
                              fontReadyTick={fontReadyTick}
                              screenshotImage={s.uploadedImage}
                              marketingMessage={s.marketingMessage}
                              texts={s.texts}
                              overlays={s.overlays}
                              deviceType={s.deviceType}
                              textColor={s.textColor}
                              backgroundColor={s.backgroundColor}
                              backgroundFillMode={s.backgroundFillMode}
                              backgroundGradient={s.backgroundGradient}
                              bezelWidth={s.bezelWidth}
                              bezelColor={s.bezelColor}
                              fontFamily={s.fontFamily}
                              fontSize={s.fontSize}
                              fontWeight={s.fontWeight}
                              textTopDistance={s.textTopDistance}
                              bezelTopDistance={s.bezelTopDistance}
                              deviceSizeFactor={s.deviceSizeFactor}
                              borderRadius={s.borderRadius}
                              screenshotId={`tablet-${originalIdx}`}
                            />
                          </div>
                        );
                      })}
                    {/* Show message if no tablet screen */}
                    {screens.filter((s) => !s.deviceType.startsWith('iphone')).length === 0 && (
                      <div className="flex items-center justify-center w-full py-4">
                        <div className="text-center text-gray-500">
                          <div className="text-3xl mb-1">Device</div>
                          <p className="text-xs">No tablet screenshots uploaded yet</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
            {screens.some((s) => Boolean(s.uploadedImage)) && (
              <CardFooter className="justify-center items-center">
                <Button onClick={() => setShowExportDialog(true)} className="bg-black text-white mt-2 border-0 hover:bg-green-700 focus:ring-4 focus:ring-green-300 font-semibold text-sm">
                  Download All as ZIP
                </Button>
              </CardFooter>
            )}
          </Card>
        </div>
      </div>


    </>
  );
}
