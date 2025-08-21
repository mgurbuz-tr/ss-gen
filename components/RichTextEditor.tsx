"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

interface RichTextEditorProps {
  value: string; // content in simple markers: **bold**, *italic*, ***bold italic*** with \n newlines
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  rightControls?: React.ReactNode;
}

type ToolbarButtonProps = {
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  title?: string;
};

function ToolbarButton({ onClick, children, className, title }: ToolbarButtonProps) {
  return (
    <Button type="button" size="sm" variant="outline" onClick={onClick} title={title} className={className}>
      {children}
    </Button>
  );
}

// Convert marker text to simple HTML for WYSIWYG display
function markersToHtml(input: string): string {
  let html = input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Newlines -> <br>
  html = html.replace(/\n/g, "<br>");

  // ***bold italic***
  html = html.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  // **bold**
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  // *italic*
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  return html;
}

// Convert HTML from editor back to marker text
function htmlToMarkers(html: string): string {
  // Normalize block boundaries to newlines
  let tmp = html;
  // Replace <div> and </p> with newlines, <br> with newline
  tmp = tmp
    .replace(/<\s*div[^>]*>/gi, "")
    .replace(/<\s*\/div\s*>/gi, "\n")
    .replace(/<\s*p[^>]*>/gi, "")
    .replace(/<\s*\/p\s*>/gi, "\n")
    .replace(/<\s*br\s*\/?>/gi, "\n");

  // Handle bold+italic (any order of nested tags)
  tmp = tmp.replace(/<(strong|b)>\s*<(em|i)>([\s\S]*?)<\/\2>\s*<\/\1>/gi, "***$3***");
  tmp = tmp.replace(/<(em|i)>\s*<(strong|b)>([\s\S]*?)<\/\2>\s*<\/\1>/gi, "***$3***");

  // Bold only
  tmp = tmp.replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**");
  // Italic only
  tmp = tmp.replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "*$2*");

  // Remove any remaining tags
  tmp = tmp.replace(/<[^>]+>/g, "");

  // Decode entities
  const textarea = document.createElement("textarea");
  textarea.innerHTML = tmp;
  let text = textarea.value;

  // Collapse multiple consecutive newlines
  text = text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

export default function RichTextEditor({ value, onChange, placeholder, className, rightControls }: RichTextEditorProps) {
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = divRef.current;
    if (!el) return;
    const currentHtml = el.innerHTML;
    const nextHtml = markersToHtml(value);
    if (currentHtml !== nextHtml) {
      el.innerHTML = nextHtml;
    }
  }, [value]);

  const handleInput = () => {
    const el = divRef.current;
    if (!el) return;
    const markers = htmlToMarkers(el.innerHTML);
    onChange(markers);
  };

  const applyCommand = (cmd: "bold" | "italic") => {
    // Use execCommand for simplicity; widely supported
    document.execCommand(cmd);
    handleInput();
  };

  return (
    <div className={className}>
      <div className="flex items-center gap-2 mb-2">
        <ToolbarButton onClick={() => applyCommand("bold")} title="Bold">B</ToolbarButton>
        <ToolbarButton onClick={() => applyCommand("italic")} className="italic" title="Italic">I</ToolbarButton>
        {rightControls && (
          <>
            {rightControls}
          </>
        )}
      </div>

      <div
        ref={divRef}
        contentEditable
        role="textbox"
        onInput={handleInput}
        className="w-full min-h-[56px] max-h-[160px] overflow-auto p-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        data-placeholder={placeholder}
        suppressContentEditableWarning
      />
      <style>{`
        [contenteditable][data-placeholder]:empty:before {
          content: attr(data-placeholder);
          color: #9CA3AF; /* gray-400 */
        }
      `}</style>
    </div>
  );
}


