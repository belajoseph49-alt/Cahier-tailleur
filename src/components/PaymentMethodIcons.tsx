import React from 'react';
import type { PaymentMethodId } from '../utils/tailor';

interface IconProps {
  className?: string;
}

/**
 * Recognizable Orange Money badge: deep black square tile with the iconic
 * opposing bright orange (#FF7900) and white diagonal exchange arrows.
 */
export function OrangeMoneyIcon({ className = 'w-12 h-12' }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Orange Money"
    >
      <rect width="64" height="64" rx="14" fill="#141414" />
      <rect x="3" y="3" width="58" height="58" rx="11" fill="none" stroke="#FF7900" strokeOpacity="0.35" strokeWidth="1.5" />
      {/* Up-right orange arrow */}
      <path
        d="M27 29.5L41.5 15H33V9.5H50.5V27H45V18.8L30.8 33L27 29.5Z"
        fill="#FF7900"
      />
      {/* Down-left white arrow */}
      <path
        d="M37 34.5L22.5 49H31V54.5H13.5V37H19V45.2L33.2 31L37 34.5Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/**
 * Recognizable MTN Mobile Money (MoMo) badge: vivid MTN yellow (#FFCC00)
 * rounded tile with the iconic navy oval ring and bold MTN wordmark.
 */
export function MTNMomoIcon({ className = 'w-12 h-12' }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="MTN Mobile Money"
    >
      <rect width="64" height="64" rx="14" fill="#FFCC00" />
      <ellipse
        cx="32"
        cy="28"
        rx="24"
        ry="13.5"
        fill="#FFCC00"
        stroke="#0A192F"
        strokeWidth="3.2"
      />
      <text
        x="32"
        y="33.2"
        textAnchor="middle"
        fill="#0A192F"
        fontFamily="system-ui, -apple-system, 'Plus Jakarta Sans', sans-serif"
        fontWeight="900"
        fontSize="14.5"
        letterSpacing="-0.5"
      >
        MTN
      </text>
      <text
        x="32"
        y="53"
        textAnchor="middle"
        fill="#0A192F"
        fontFamily="system-ui, -apple-system, 'Plus Jakarta Sans', sans-serif"
        fontWeight="800"
        fontSize="9.5"
        letterSpacing="0.8"
      >
        MoMo
      </text>
    </svg>
  );
}

/**
 * Recognizable Visa card badge: deep Visa navy (#1434CB) tile with bold italic
 * white VISA wordmark and classic gold/amber accent stripe.
 */
export function VisaCardIcon({ className = 'w-12 h-12' }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Carte Visa"
    >
      <rect width="64" height="64" rx="14" fill="#1434CB" />
      <rect x="0" y="0" width="64" height="10" rx="0" fill="#0F279D" clipPath="url(#visa-clip)" />
      <clipPath id="visa-clip">
        <rect width="64" height="64" rx="14" />
      </clipPath>
      {/* Classic gold accent corner */}
      <path d="M9 22L19 22L17 26.5L7.5 26.5Z" fill="#F7B600" />
      <text
        x="33"
        y="38.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="system-ui, -apple-system, 'Plus Jakarta Sans', sans-serif"
        fontStyle="italic"
        fontWeight="900"
        fontSize="19"
        letterSpacing="-0.8"
      >
        VISA
      </text>
      <rect x="11" y="45" width="42" height="3.5" rx="1.75" fill="#F7B600" />
    </svg>
  );
}

/**
 * Contactless Tap & Pay badge: sleek ocean-blue gradient tile with NFC waves.
 */
export function TapPayIcon({ className = 'w-12 h-12' }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label="Tap & Pay"
    >
      <defs>
        <linearGradient id="tap-pay-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E8AD0" />
          <stop offset="100%" stopColor="#084C77" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#tap-pay-grad)" />
      <rect x="12" y="21" width="40" height="26" rx="5" fill="#FFFFFF" fillOpacity="0.16" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.8" />
      <rect x="17" y="27" width="8" height="6" rx="1.5" fill="#FFD166" />
      <path d="M35 28.5c2 2.2 2 5.8 0 8" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M39.5 25c3.8 4.2 3.8 10.8 0 15" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M44 21.5c5.5 6.2 5.5 15.8 0 22" fill="none" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function PaymentMethodBrandIcon({
  id,
  className = 'w-12 h-12',
}: {
  id: PaymentMethodId;
  className?: string;
}) {
  switch (id) {
    case 'orange_money':
      return <OrangeMoneyIcon className={className} />;
    case 'mtn_momo':
      return <MTNMomoIcon className={className} />;
    case 'card':
      return <VisaCardIcon className={className} />;
    case 'tap_pay':
    default:
      return <TapPayIcon className={className} />;
  }
}
