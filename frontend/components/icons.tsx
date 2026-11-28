import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 20, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconNfc = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 8.5a5 5 0 0 1 0 7" />
    <path d="M9.5 6a8.5 8.5 0 0 1 0 12" />
    <path d="M13 3.5a12 12 0 0 1 0 17" />
    <circle cx="3.5" cy="12" r="1" fill="currentColor" />
  </Base>
);

export const IconOverview = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="7" height="9" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="5" rx="1.5" />
    <rect x="13.5" y="11.5" width="7" height="9" rx="1.5" />
    <rect x="3.5" y="15.5" width="7" height="5" rx="1.5" />
  </Base>
);

export const IconPeople = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" />
    <path d="M18.5 14.2A6.5 6.5 0 0 1 21.5 20" />
  </Base>
);

export const IconCard = (p: IconProps) => (
  <Base {...p}>
    <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
    <path d="M6 14.5h4" />
    <path d="M15.5 9.5a2.5 2.5 0 0 1 0 4" />
    <path d="M17.8 8a4.8 4.8 0 0 1 0 7" />
  </Base>
);

export const IconLog = (p: IconProps) => (
  <Base {...p}>
    <path d="M8 6h12" />
    <path d="M8 12h12" />
    <path d="M8 18h12" />
    <circle cx="4" cy="6" r="1" fill="currentColor" />
    <circle cx="4" cy="12" r="1" fill="currentColor" />
    <circle cx="4" cy="18" r="1" fill="currentColor" />
  </Base>
);

export const IconScan = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 8V6a2.5 2.5 0 0 1 2.5-2.5h2" />
    <path d="M16 3.5h2A2.5 2.5 0 0 1 20.5 6v2" />
    <path d="M20.5 16v2a2.5 2.5 0 0 1-2.5 2.5h-2" />
    <path d="M8 20.5H6A2.5 2.5 0 0 1 3.5 18v-2" />
    <path d="M9.5 9.5a3.5 3.5 0 0 1 0 5" />
    <path d="M12.5 8a6 6 0 0 1 0 8" />
  </Base>
);

export const IconCheck = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Base>
);

export const IconX = (p: IconProps) => (
  <Base {...p}>
    <path d="M6.5 6.5l11 11" />
    <path d="M17.5 6.5l-11 11" />
  </Base>
);

export const IconSearch = (p: IconProps) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </Base>
);

export const IconPlus = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </Base>
);

export const IconLock = (p: IconProps) => (
  <Base {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
  </Base>
);

export const IconUnlock = (p: IconProps) => (
  <Base {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2" />
    <path d="M8 10.5V8a4 4 0 0 1 7.6-1.7" />
  </Base>
);

export const IconRefresh = (p: IconProps) => (
  <Base {...p}>
    <path d="M20 11a8 8 0 0 0-14.6-4.5L4 8" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.6 4.5L20 16" />
    <path d="M20 20v-4h-4" />
  </Base>
);

export const IconArrow = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12h14" />
    <path d="M13 6l6 6-6 6" />
  </Base>
);

export const IconDownload = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 4v11" />
    <path d="M7.5 10.5L12 15l4.5-4.5" />
    <path d="M4.5 19.5h15" />
  </Base>
);

export const IconLogout = (p: IconProps) => (
  <Base {...p}>
    <path d="M14 4.5h3.5a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H14" />
    <path d="M10 8l-4 4 4 4" />
    <path d="M6 12h9.5" />
  </Base>
);

export const IconGate = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 20V6.5A2.5 2.5 0 0 1 6.5 4h0A2.5 2.5 0 0 1 9 6.5V20" />
    <path d="M9 11h11" />
    <path d="M2.5 20h19" />
  </Base>
);
