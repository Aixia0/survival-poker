"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

export function PaperAsset({
  src,
  alt,
  label,
  emoji,
  width,
  height,
  className,
}: {
  src: string;
  alt: string;
  label: string;
  emoji?: string;
  width: number;
  height: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={cn("paper-asset", className)}
      style={{ width, height }}
      data-asset={src}
    >
      {failed ? (
        <span className="paper-asset-fallback" aria-label={alt}>
          {emoji ? <span className="paper-asset-emoji">{emoji}</span> : null}
          <span className="paper-asset-label">{label}</span>
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
