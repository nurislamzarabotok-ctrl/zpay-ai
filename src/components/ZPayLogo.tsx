"use client";

import React, { useId } from "react";

export function ZPayLogo({ size = 34 }: { size?: number }) {
  const uid = useId().replace(/:/g, "");
  const gradId = `zpayGold_${uid}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="ZPayAI emblem"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={gradId} x1="6" y1="4" x2="34" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F7D060" />
          <stop offset="48%" stopColor="#D99B00" />
          <stop offset="100%" stopColor="#A67100" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="11"
        fill="#FFFFFF"
        stroke="#E4E0D5"
        strokeWidth="1.5"
      />
      <path
        d="M12.5 12.5H27.5L13 27.5H27.5"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M20 8.5V11.5M20 28.5V31.5"
        stroke={`url(#${gradId})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
