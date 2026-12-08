"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Progress bar tipis (2px) di bagian paling atas layar untuk memberi umpan balik
 * halus setiap kali berpindah halaman.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    setVisible(true);
    setProgress(35);

    const t1 = window.setTimeout(() => setProgress(85), 80);
    const t2 = window.setTimeout(() => setProgress(100), 200);
    const t3 = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 360);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [pathname, searchParams]);

  if (!visible) return null;

  return (
    <div className="route-progress" aria-hidden="true">
      <div
        className="route-progress-bar"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
