import React from "react";

/** Zingo's leaf and three nodes, redrawn for the small sizes in desktop navigation. */
const BrandMark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
    <rect width="40" height="40" rx="12" fill="var(--bg-accent)" />
    <g stroke="var(--fg-on-accent)" strokeWidth="2.35" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.5 30.5C10 20 13 15.5 18 14s9.5-.5 12.5-5.5c.4 12-5.2 19.3-21 22Z" />
      <path d="M10 30q10-3 14-10" />
      <g fill="var(--fg-on-accent)">
        <circle cx="10" cy="30" r="1.9" />
        <circle cx="17.6" cy="14.1" r="1.75" />
        <circle cx="30" cy="9" r="1.9" />
      </g>
    </g>
  </svg>
);

export default BrandMark;
