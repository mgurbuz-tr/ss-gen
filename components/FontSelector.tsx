import { useState, useEffect, useRef } from "react";
import { loadFont } from "@/lib/useFontLoader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

interface FontSelectorProps {
  value: string;
  onChange: (font: string) => void;
}

interface GoogleFont {
  family: string;
  variants: string[];
  category: string;
}

// Define the weights we want to load for each font
const FONT_WEIGHTS_TO_LOAD = "100,200,300,400,500,600,700,800,900";

const FontSelector = ({ value, onChange }: FontSelectorProps) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [popularFonts, setPopularFonts] = useState<GoogleFont[]>([]);
  const [searchResults, setSearchResults] = useState<GoogleFont[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadedFonts, setLoadedFonts] = useState<string[]>([]);
  const requestedFontsRef = useRef<Set<string>>(new Set());
  const [previewFont, setPreviewFont] = useState<string | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement>(null);

  // List of pre-selected popular Google Fonts
  const POPULAR_GOOGLE_FONTS = [
    "Roboto",
    "Open Sans",
    "Lato",
    "Montserrat",
    "Roboto Condensed",
    "Source Sans Pro",
    "Oswald",
    "Poppins",
    "Roboto Mono",
    "Raleway",
    "Inter",
    "Nunito",
    "Playfair Display",
    "Rubik",
    "Work Sans",
    "PT Sans",
    "Merriweather",
    "Noto Sans",
    "Ubuntu",
  ];

  // Removed auto-loading of current font to avoid background font fetching

  // Load popular fonts when modal is opened
  useEffect(() => {
    if (isModalOpen && popularFonts.length === 0) {
      fetchPopularFonts();
    }
    if (isModalOpen) {
      const current = value.split(",")[0].replace(/['"]/g, "").trim();
      setPreviewFont(current || null);
    }
  }, [isModalOpen, popularFonts.length]);

  // Handle search queries
  useEffect(() => {
    if (searchQuery.trim() === "") {
      setSearchResults([]);
      return;
    }

    const delayDebounce = setTimeout(() => {
      searchGoogleFonts(searchQuery);
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  const fetchPopularFonts = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `https://www.googleapis.com/webfonts/v1/webfonts?key=AIzaSyAOES8EmKhuJEnsn9kS1XKBpxxp-TgN8Jc&sort=popularity`
      );
      const data = await response.json();

      // Filter to just include our pre-selected popular fonts
      const filteredFonts = data.items.filter((font: GoogleFont) =>
        POPULAR_GOOGLE_FONTS.includes(font.family)
      );

      setPopularFonts(filteredFonts);
    } catch (error) {
      console.error("Error fetching Google Fonts:", error);
      // Fallback to a static list if API fails
      setPopularFonts(
        POPULAR_GOOGLE_FONTS.map((font) => ({
          family: font,
          variants: ["regular"],
          category: "sans-serif",
        }))
      );
    } finally {
      setIsLoading(false);
    }
  };

  const searchGoogleFonts = async (query: string) => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `https://www.googleapis.com/webfonts/v1/webfonts?key=AIzaSyAOES8EmKhuJEnsn9kS1XKBpxxp-TgN8Jc&sort=popularity`
      );
      const data = await response.json();

      // Search through all Google Fonts
      const results = data.items
        .filter((font: GoogleFont) =>
          font.family.toLowerCase().includes(query.toLowerCase())
        )
        .slice(0, 20); // Limit results to prevent performance issues

      setSearchResults(results);
    } catch (error) {
      console.error("Error searching Google Fonts:", error);
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreviewFont = (fontFamily: string) => {
    if (loadedFonts.includes(fontFamily)) return;
    if (requestedFontsRef.current.has(fontFamily)) return;
    requestedFontsRef.current.add(fontFamily);
    loadFont(fontFamily, () => setLoadedFonts((prev) => [...prev, fontFamily]));
  };

  const handleSelectFont = (fontFamily: string) => {
    loadFont(fontFamily, () => {
      setLoadedFonts((prev) => [...prev, fontFamily]);
      onChange(`${fontFamily}, sans-serif`);
      setIsModalOpen(false);
    });
  };

  // Update isolated iframe preview when previewFont changes
  useEffect(() => {
    if (!isModalOpen) return;
    const doc = previewIframeRef.current?.contentDocument;
    if (!doc) return;
    const family = (previewFont || value.split(",")[0].replace(/['"]/g, "").trim());
    const gfFamily = family.replace(/\s+/g, "+");
    const weights = FONT_WEIGHTS_TO_LOAD.split(",").join(";");
    const html = `<!doctype html>
<html>
  <head>
    <meta charset=\"utf-8\" />
    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
    <link rel=\"preconnect\" href=\"https://fonts.googleapis.com\" />
    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin />
    <link href=\"https://fonts.googleapis.com/css2?family=${gfFamily}:wght@${weights}&display=swap\" rel=\"stylesheet\" />
    <style>
      body { margin: 0; padding: 12px; font-family: '${family}', sans-serif; }
      .title { font-size: 18px; font-weight: 600; margin-bottom: 8px; }
      .sample { font-size: 16px; color: #111827; }
      .muted { font-size: 12px; color: #6B7280; margin-top: 6px; }
    </style>
  </head>
  <body>
    <div class=\"title\">${family}</div>
    <div class=\"sample\">ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789</div>
    <div class=\"muted\">Weights: ${FONT_WEIGHTS_TO_LOAD}</div>
  </body>
 </html>`;
    doc.open();
    doc.write(html);
    doc.close();
  }, [previewFont, isModalOpen, value]);

  // Determine which fonts to display
  const displayFonts = searchQuery.trim() !== "" ? searchResults : popularFonts;

  return (
    <div>
      <div className="relative">
        <Button type="button" variant="outline" className="w-full justify-between" onClick={() => setIsModalOpen(true)}>
          <span style={{ fontFamily: value }} className="font-medium">
            {value.split(",")[0].replace(/['"]/g, "")}
          </span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 opacity-60"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fillRule="evenodd"
              d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </Button>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-3xl w-[90vw] max-h-[85vh] overflow-hidden">
          <DialogHeader className="sticky top-0 z-10 bg-background">
            <DialogTitle>Select a Google Font</DialogTitle>
            <Input
              type="text"
              placeholder="Search from all Google Fonts..."
              className="mt-3"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </DialogHeader>
          <div className="overflow-y-auto max-h-[60vh]">
            <div className="sticky top-0 z-10 bg-background mb-3 border-b">
              <iframe ref={previewIframeRef} title="Font Preview" className="w-full h-[96px] bg-white" />
            </div>
            {isLoading ? (
              <div className="flex justify-center items-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
              </div>
            ) : displayFonts.length === 0 ? (
              <div className="text-center p-8 text-gray-500 font-secondary">
                {searchQuery.trim() !== ""
                  ? "No fonts found matching your search."
                  : "Loading fonts..."}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayFonts.map((font) => {
                  return (
                    <Button
                      key={font.family}
                      variant="outline"
                      className="p-3 h-auto justify-start text-left"
                      onClick={() => handleSelectFont(font.family)}
                      onMouseEnter={() => {
                        setPreviewFont(font.family);
                        handlePreviewFont(font.family);
                      }}
                    >
                      <div className="w-full">
                        <div className="flex justify-between items-center">
                          <div className="font-medium text-base">
                            {font.family}
                          </div>
                          <div className="text-xs text-gray-500 font-secondary">
                            {font.category}
                          </div>
                        </div>
                        <div className="mt-2 text-base text-gray-800">
                          The quick brown fox jumps over the lazy dog
                        </div>
                      </div>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FontSelector;
