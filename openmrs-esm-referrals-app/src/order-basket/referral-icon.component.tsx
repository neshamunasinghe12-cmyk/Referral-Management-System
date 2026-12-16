import React from 'react';

interface ReferralIconProps {
  isTablet?: boolean;
}

export function ReferralIcon({ isTablet }: ReferralIconProps) {
  const size = isTablet ? 40 : 24;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M24 0H0V24H24V0Z" fill="#9EF0F0" />
      <path
        d="M6.5 8.5H17.5M17.5 8.5L14 5M17.5 8.5L14 12"
        stroke="#005D5D"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 15.5H6.5M6.5 15.5L10 12M6.5 15.5L10 19"
        stroke="#005D5D"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default ReferralIcon;
