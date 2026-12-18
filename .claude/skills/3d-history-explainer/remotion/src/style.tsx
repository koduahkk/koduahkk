// Shared comic look: ink outline, one halftone shadow tone, hard highlights (see ../descriptions.md).
import React, { useId } from 'react';

export const INK = '#121318';
export const C = {
  limo: '#2c3240', army: '#4c5146', grey: '#55584f', chrome: '#c9ced6', tyre: '#17181b',
  olive: '#4d5236', red: '#b3121c', lamp: '#fff2d6', glass: '#9fb0c4', cream: '#e8dcc0',
};
export const shade = (hex: string, k = 0.6) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

/** halftone dots used over every shadow tone */
export const Defs: React.FC = () => (
  <defs>
    <pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <circle cx="4.5" cy="4.5" r="2.1" fill={INK} fillOpacity="0.38" />
    </pattern>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="10" result="b" />
      <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  </defs>
);

/** a filled, inked shape whose lower part (below shadowY) is in shadow with halftone */
export const Part: React.FC<{ d: string; fill: string; shadowY?: number; hi?: string; w?: number; k?: number }> =
  ({ d, fill, shadowY, hi, w = 7, k = 0.6 }) => {
    const id = useId().replace(/:/g, '');
    return (
      <g>
        <clipPath id={id}><path d={d} /></clipPath>
        <path d={d} fill={fill} />
        {shadowY !== undefined && (
          <g clipPath={`url(#${id})`}>
            <rect x={-5000} y={shadowY} width={10000} height={5000} fill={shade(fill, k)} />
            <rect x={-5000} y={shadowY} width={10000} height={5000} fill="url(#dots)" />
          </g>
        )}
        {hi && <path d={hi} fill="#ffffff" fillOpacity={0.28} clipPath={`url(#${id})`} />}
        <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinejoin="round" />
      </g>
    );
  };

export const Line: React.FC<{ d: string; w?: number; c?: string; o?: number }> = ({ d, w = 3, c = INK, o = 1 }) => (
  <path d={d} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={o} />
);

/** spoked wheel; angle in degrees (turn it from the frame number) */
export const Wheel: React.FC<{ x: number; y: number; r: number; angle: number; spokes?: number; hub?: string; thin?: boolean }> =
  ({ x, y, r, angle, spokes = 12, hub = C.chrome, thin = false }) => {
    const rim = thin ? r * 0.9 : r * 0.62;
    return (
      <g>
        <circle cx={x} cy={y} r={r} fill={C.tyre} stroke={INK} strokeWidth={7} />
        {!thin && <circle cx={x} cy={y} r={r * 0.86} fill="none" stroke="#2a2c31" strokeWidth={3} />}
        <circle cx={x} cy={y} r={rim} fill={thin ? 'none' : shade(hub, 0.8)} stroke={INK} strokeWidth={thin ? 4 : 4} />
        <g transform={`rotate(${angle} ${x} ${y})`}>
          {Array.from({ length: spokes }, (_, i) => {
            const a = (i / spokes) * Math.PI * 2;
            return <line key={i} x1={x} y1={y} x2={x + Math.cos(a) * rim} y2={y + Math.sin(a) * rim}
              stroke={thin ? C.chrome : INK} strokeWidth={thin ? 3 : 2.5} />;
          })}
        </g>
        <circle cx={x} cy={y} r={r * 0.2} fill={hub} stroke={INK} strokeWidth={4} />
        <circle cx={x - r * 0.06} cy={y - r * 0.06} r={r * 0.07} fill="#fff" fillOpacity={0.7} />
      </g>
    );
  };

export const Frame: React.FC<{ w: number; h: number; children: React.ReactNode }> = ({ w, h, children }) => (
  <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute' }}>
    <Defs />
    {children}
  </svg>
);
