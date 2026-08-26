import React from "react";

export function FlagFI({ size = 18, className = "" }) {
  return (
    <svg
      width={size}
      height={Math.round((size * 11) / 18)}
      viewBox="0 0 18 11"
      className={className}
      style={{ borderRadius: "2px", overflow: "hidden", display: "inline-block", verticalAlign: "middle" }}
    >
      <rect width="18" height="11" fill="#ffffff" />
      <rect width="18" height="3" y="4" fill="#003580" />
      <rect width="3" height="11" x="5" fill="#003580" />
    </svg>
  );
}

export function FlagEN({ size = 18, className = "" }) {
  return (
    <svg
      width={size}
      height={Math.round((size * 11) / 18)}
      viewBox="0 0 60 30"
      className={className}
      style={{ borderRadius: "2px", overflow: "hidden", display: "inline-block", verticalAlign: "middle" }}
    >
      <clipPath id="s">
        <path d="M0,0 v30 h60 v-30 z" />
      </clipPath>
      <clipPath id="t">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <g clipPath="url(#s)">
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#t)" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}

export function FlagSV({ size = 18, className = "" }) {
  return (
    <svg
      width={size}
      height={Math.round((size * 10) / 16)}
      viewBox="0 0 16 10"
      className={className}
      style={{ borderRadius: "2px", overflow: "hidden", display: "inline-block", verticalAlign: "middle" }}
    >
      <rect width="16" height="10" fill="#006aa7" />
      <rect width="16" height="2" y="4" fill="#fecc00" />
      <rect width="2" height="10" x="5" fill="#fecc00" />
    </svg>
  );
}
