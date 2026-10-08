"use client";

import Image from "next/image";
import { useState } from "react";
import type { WatchProvider } from "@/lib/movie-extras";
import styles from "./movie-extras.module.css";

export function WatchProviderBadge({ provider }: { provider: WatchProvider }) {
  const [failed, setFailed] = useState(false);
  return <span className={styles.provider}>
    <span className={styles.logo} aria-hidden="true">
      {provider.logo && !failed ? <Image src={provider.logo} alt="" width={32} height={32} unoptimized loading="lazy" onError={() => setFailed(true)} /> : provider.name.slice(0, 1)}
    </span>
    <span>{provider.name}</span>
  </span>;
}
