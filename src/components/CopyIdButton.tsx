"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

interface CopyIdButtonProps {
  value: string;
  label?: string;
  showText?: boolean;
}

export function CopyIdButton({
  value,
  label = "Salin ID Shipment",
  showText = false,
}: CopyIdButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Fallback untuk browser lama
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  if (showText) {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className="btn sm-btn"
        title={copied ? "Tersalin!" : label}
        aria-label={copied ? "ID Shipment tersalin" : label}
        style={{
          color: copied ? "var(--ok)" : undefined,
          borderColor: copied ? "var(--ok)" : undefined,
        }}
      >
        {copied ? (
          <Check size={13} strokeWidth={2} aria-hidden="true" />
        ) : (
          <Copy size={13} strokeWidth={1.8} aria-hidden="true" />
        )}
        <span>{copied ? "Tersalin" : "Salin ID"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="copy-inline-btn"
      title={copied ? "Tersalin!" : `${label} (${value})`}
      aria-label={copied ? "ID Shipment tersalin" : `${label} ${value}`}
      data-copied={copied ? "true" : undefined}
    >
      {copied ? (
        <Check size={13} strokeWidth={2.2} aria-hidden="true" />
      ) : (
        <Copy size={13} strokeWidth={1.8} aria-hidden="true" />
      )}
    </button>
  );
}
