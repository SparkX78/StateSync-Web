import React, { useEffect, useState } from 'react';

export const FALLBACK_FOOD_IMAGE = '/images/food/fallback-food.svg';

interface FoodImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  fallbackSrc?: string;
}

export const FoodImage: React.FC<FoodImageProps> = ({
  src,
  fallbackSrc = FALLBACK_FOOD_IMAGE,
  alt = 'Food item',
  className = '',
  onError,
  ...rest
}) => {
  const normalizedSrc = src && src.trim().length > 0 ? src : fallbackSrc;
  const [currentSrc, setCurrentSrc] = useState<string>(normalizedSrc);

  useEffect(() => {
    setCurrentSrc(src && src.trim().length > 0 ? src : fallbackSrc);
  }, [src, fallbackSrc]);

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={className}
      onError={(e) => {
        if (currentSrc !== fallbackSrc) {
          setCurrentSrc(fallbackSrc);
        }
        if (onError) {
          onError(e);
        }
      }}
      {...rest}
    />
  );
};
