import React from 'react';

export default function BrandLogo({ className = 'h-9 w-9' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="po-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
        <linearGradient id="po-shield" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#po-bg)" />
      {/* Protective Earth / Radar Shield */}
      <path
        d="M32 11L49 18.5V31.5C49 42.5 41.6 50.8 32 54C22.4 50.8 15 42.5 15 31.5V18.5L32 11Z"
        fill="url(#po-shield)"
        fillOpacity="0.16"
        stroke="url(#po-shield)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Leaf / Wave Telemetry Pulse */}
      <path
        d="M21 33H26.5L29.5 26L34.5 39L37.5 33H43"
        fill="none"
        stroke="#F8FAFC"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Live Alert Beacon */}
      <circle cx="48" cy="16" r="5" fill="#FF3B30" stroke="#0F172A" strokeWidth="2" />
    </svg>
  );
}
