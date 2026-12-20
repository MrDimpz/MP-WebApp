import React, { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface ArtworkTileProps {
  src?: string | null;
  alt: string;
  sizeClass?: string;
  roundedClass?: string;
  iconSize?: number;
}

export const ArtworkTile: React.FC<ArtworkTileProps> = ({
  src,
  alt,
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-lg',
  iconSize = 18,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} shrink-0 bg-gradient-to-br from-[#2B0948] via-[#1B052E] to-[#11031D] border border-[#D4A437]/25 flex items-center justify-center text-[#F6C915]/60`}
        aria-label={alt}
      >
        <Disc3 style={{ width: iconSize, height: iconSize }} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${roundedClass} shrink-0 object-cover border border-[#D4A437]/25 bg-[#11031D]`}
    />
  );
};
