import React, { useState } from 'react';
import type { ProductImage } from '../types/store.ts';

interface ProductVisualProps {
  image: ProductImage;
  productName: string;
  className?: string;
  zoomable?: boolean;
}

export const ProductVisual: React.FC<ProductVisualProps> = ({
  image,
  productName,
  className = '',
  zoomable = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [zoomActive, setZoomActive] = useState(false);
  const [pan, setPan] = useState({ x: 50, y: 50 });

  const hasValidPhoto = Boolean(image.url && image.url.trim() !== '' && !imgFailed);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!zoomable || !zoomActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setPan({ x, y });
  };

  if (hasValidPhoto) {
    return (
      <div
        className={`relative overflow-hidden bg-[#F6ECEE] ${zoomable ? 'cursor-zoom-in' : ''} ${className}`}
        onMouseEnter={() => zoomable && setZoomActive(true)}
        onMouseLeave={() => {
          setZoomActive(false);
          setPan({ x: 50, y: 50 });
        }}
        onMouseMove={handleMouseMove}
        onClick={() => zoomable && setZoomActive((z) => !z)}
      >
        <img
          src={image.url}
          alt={image.alt || productName}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out"
          style={
            zoomable && zoomActive
              ? { transform: 'scale(1.85)', transformOrigin: `${pan.x}% ${pan.y}%` }
              : undefined
          }
        />
      </div>
    );
  }

  // Bespoke luxury studio packaging SVG visual for secondary angles and botanical SKUs
  const vt = image.visualType || 'serum';

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#FFF9FA] via-[#FBF1F3] to-[#F5E8E3] ${className}`}
      role="img"
      aria-label={image.alt || productName}
    >
      <div className="pointer-events-none absolute inset-0 opacity-45" style={{ backgroundImage: 'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.95), transparent 55%)' }} />
      <svg viewBox="0 0 240 240" className="relative z-10 h-3/4 w-3/4 drop-shadow-[0_14px_24px_rgba(62,38,41,0.08)]" fill="none">
        <defs>
          <linearGradient id={`roseGold-${vt}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EAD0C6" />
            <stop offset="50%" stopColor="#D4A99D" />
            <stop offset="100%" stopColor="#B8887C" />
          </linearGradient>
          <linearGradient id={`blushGlass-${vt}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FDF0F2" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#F0CFD5" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id={`ivoryGlass-${vt}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFDFC" />
            <stop offset="100%" stopColor="#F4E7DE" />
          </linearGradient>
        </defs>

        {/* Travertine plinth */}
        <ellipse cx="120" cy="202" rx="74" ry="12" fill="#EADAD3" opacity="0.65" />

        {(vt === 'serum' || vt === 'oil') && (
          <g>
            <rect x="86" y="88" width="68" height="106" rx="16" fill={`url(#blushGlass-${vt})`} stroke="#DFBCC3" strokeWidth="1.2" />
            <rect x="103" y="70" width="34" height="20" rx="4" fill={`url(#roseGold-${vt})`} />
            <path d="M111 70 C111 46, 129 46, 129 70" fill="#FFFDFB" stroke="#DFCAC5" strokeWidth="1" />
            <rect x="96" y="122" width="48" height="44" rx="4" fill="#FFFDFB" fillOpacity="0.78" />
            <text x="120" y="141" textAnchor="middle" fill="#4A2E31" fontSize="8" fontFamily="Cormorant Garamond, serif" letterSpacing="1.6">HERA GLOW</text>
            <text x="120" y="153" textAnchor="middle" fill="#8A676B" fontSize="5.5" fontFamily="Plus Jakarta Sans, sans-serif">{vt === 'oil' ? 'BOTANICAL OIL' : 'TREATMENT SERUM'}</text>
          </g>
        )}

        {(vt === 'cleanser' || vt === 'toner' || vt === 'eye') && (
          <g>
            <rect x="90" y="72" width="60" height="122" rx="14" fill={`url(#ivoryGlass-${vt})`} stroke="#E4D2CC" strokeWidth="1.2" />
            <rect x="104" y="52" width="32" height="22" rx="5" fill={`url(#roseGold-${vt})`} />
            <rect x="115" y="40" width="10" height="14" rx="3" fill="#F5DFE3" />
            <rect x="115" y="40" width="22" height="6" rx="3" fill="#EECFCE" />
            <rect x="98" y="114" width="44" height="46" rx="4" fill="#FCF3F5" stroke="#EBDAE0" strokeWidth="0.8" />
            <text x="120" y="135" textAnchor="middle" fill="#4A2E31" fontSize="7.5" fontFamily="Cormorant Garamond, serif" letterSpacing="1.5">HERA GLOW</text>
            <text x="120" y="147" textAnchor="middle" fill="#8A676B" fontSize="5" fontFamily="Plus Jakarta Sans, sans-serif">{vt.toUpperCase()}</text>
          </g>
        )}

        {(vt === 'cream' || vt === 'mask' || vt === 'lip') && (
          <g>
            <rect x="68" y="114" width="104" height="76" rx="18" fill={`url(#blushGlass-${vt})`} stroke="#DFBCC3" strokeWidth="1.2" />
            <rect x="72" y="96" width="96" height="22" rx="8" fill={`url(#roseGold-${vt})`} />
            <rect x="86" y="136" width="68" height="34" rx="4" fill="#FFFDFB" fillOpacity="0.82" />
            <text x="120" y="152" textAnchor="middle" fill="#4A2E31" fontSize="8" fontFamily="Cormorant Garamond, serif" letterSpacing="1.6">HERA GLOW</text>
            <text x="120" y="162" textAnchor="middle" fill="#8A676B" fontSize="5.2" fontFamily="Plus Jakarta Sans, sans-serif">{vt === 'lip' ? 'LIP NECTAR' : vt === 'mask' ? 'BOTANICAL MASK' : 'BARRIER CREAM'}</text>
          </g>
        )}

        {(vt === 'sunscreen' || vt === 'bundle') && (
          <g>
            <path d="M88 52 L152 52 L144 172 L96 172 Z" fill={`url(#blushGlass-${vt})`} stroke="#DFBCC3" strokeWidth="1.2" />
            <rect x="86" y="46" width="68" height="9" rx="2" fill="#EED3D8" />
            <rect x="104" y="172" width="32" height="20" rx="5" fill={`url(#roseGold-${vt})`} />
            <text x="120" y="106" textAnchor="middle" fill="#4A2E31" fontSize="8" fontFamily="Cormorant Garamond, serif" letterSpacing="1.6">HERA GLOW</text>
            <text x="120" y="118" textAnchor="middle" fill="#8A676B" fontSize="5.2" fontFamily="Plus Jakarta Sans, sans-serif">SPF 50+ PA++++</text>
          </g>
        )}
      </svg>
    </div>
  );
};
