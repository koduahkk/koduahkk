// 2. Open touring car (escort), field grey, hood folded, four seated silhouettes (descriptions.md §2)
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, Frame, Line, Part, Wheel, INK } from '../style';

export const TOURING = { w: 1180, h: 470 };
export const Touring: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useCurrentFrame(), spin = f * 13 * speed;
  const G = 452, R = 74, body = C.grey;
  const person = (x: number, y: number, k = 1) => (
    <g key={x}>
      <path d={`M ${x - 34 * k} ${y + 70} C ${x - 36 * k} ${y + 30} ${x - 20 * k} ${y + 18} ${x} ${y + 18} C ${x + 20 * k} ${y + 18} ${x + 36 * k} ${y + 30} ${x + 34 * k} ${y + 70} Z`} fill="#1f2024" stroke={INK} strokeWidth={5} />
      <circle cx={x} cy={y} r={20 * k} fill="#1f2024" stroke={INK} strokeWidth={5} />
      <path d={`M ${x - 24 * k} ${y - 8} L ${x + 26 * k} ${y - 8} L ${x + 14 * k} ${y - 22} L ${x - 14 * k} ${y - 22} Z`} fill="#2b2c30" stroke={INK} strokeWidth={4} />
    </g>
  );
  return (
    <Frame w={TOURING.w} h={TOURING.h}>
      <Wheel x={130} y={292} r={58} angle={0} spokes={10} />
      {[person(330, 196), person(440, 192), person(580, 196), person(690, 190)]}
      <Part d="M 168 260 C 150 262 140 282 150 300 L 300 300 L 300 262 Z" fill="#6b655a" shadowY={284} />
      <Part d="M 160 370 L 166 300 C 170 282 190 272 220 272 L 730 272 L 1060 290 C 1100 296 1120 330 1124 370 Z" fill={body} shadowY={326}
        hi="M 220 278 L 730 278 L 1050 294 L 1050 302 L 730 286 L 220 286 Z" />
      <Part d="M 748 274 L 776 176 L 790 178 L 764 276 Z" fill="#cfd8e2" w={4} />
      <Line d="M 758 274 L 784 176" w={5} c={C.chrome} />
      {Array.from({ length: 9 }, (_, i) => <Line key={i} d={`M ${880 + i * 18} 300 L ${878 + i * 18} 340`} w={3} />)}
      <Part d="M 1100 262 C 1100 254 1130 254 1130 262 L 1134 366 L 1098 366 Z" fill={C.chrome} w={5} />
      <Part d="M 160 384 C 166 312 250 288 330 292 C 396 296 424 334 430 380 Z" fill={body} shadowY={352} />
      <Part d="M 820 384 C 830 306 930 284 1010 290 C 1080 296 1110 332 1116 384 Z" fill={body} shadowY={352} />
      <Part d="M 420 372 L 830 372 L 830 386 L 420 386 Z" fill="#3a3c36" w={5} />
      <circle cx={1108} cy={296} r={26} fill={C.chrome} stroke={INK} strokeWidth={5} />
      <circle cx={1112} cy={296} r={16} fill={C.lamp} stroke={INK} strokeWidth={3} />
      <Wheel x={296} y={G - R} r={R} angle={spin} />
      <Wheel x={960} y={G - R} r={R} angle={spin} />
    </Frame>
  );
};
