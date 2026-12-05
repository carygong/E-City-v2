import React, { useState } from 'react';
import dawnCoinImg from '../assets/images/currency_dawn_coin_1796504572006.jpg';

interface CurrencyIconProps {
  size?: number;
  className?: string;
}

export const CurrencyIcon: React.FC<CurrencyIconProps> = ({
  size = 24,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        aria-label="Dawn Coin icon"
        style={{ width: size, height: size }}
        className={`inline-flex items-center justify-center border-2 border-slate-900 font-mono text-[10px] font-bold shrink-0 bg-amber-400 text-slate-950 ${className}`}
      >
        DC
      </span>
    );
  }

  return (
    <img
      src={dawnCoinImg}
      alt="Dawn Coin icon"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      style={{ width: size, height: size }}
      className={`pixel-art-crisp object-cover border-2 border-slate-900 dark:border-slate-500 shrink-0 ${className}`}
    />
  );
};
