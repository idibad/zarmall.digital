import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  className?: string;
}

/**
 * Renders the exact original ZARMALL brand logo asset (cropped transparent PNG).
 * On dark surfaces (`variant="light"`), wraps the exact logo in a soft linen pill
 * so its original charcoal and emerald tones stay 100% authentic.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  className = 'h-7 w-auto',
}) => {
  if (variant === 'light') {
    return (
      <span className="inline-flex items-center rounded-xl bg-[#dedcd6] px-3 py-1.5">
        <img
          src="./images/zarmall-logo.png"
          alt="ZARMALL"
          decoding="async"
          className={`${className} object-contain select-none`}
        />
      </span>
    );
  }

  return (
    <img
      src="./images/zarmall-logo.png"
      alt="ZARMALL"
      decoding="async"
      className={`${className} object-contain select-none`}
    />
  );
};
