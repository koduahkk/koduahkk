// 1. Parade limousine: long black 1930s state car, side view facing right (descriptions.md §1)
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, Frame, Line, Part, Wheel, shade } from '../style';

export const LIMO = { w: 1320, h: 520 };
export const Limo: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useCurrentFrame();
  const spin = f * 12 * speed, flut = Math.sin(f * 0.9) * 10;
  const G = 498, R = 80;
  const body = C.limo;
  return (
    <Frame w={LIMO.w} h={LIMO.h}>
      {/* spare wheel behind the rear wing */}
      <Wheel x={150} y={318} r={64} angle={0} spokes={10} />
      {/* folded fabric hood */}
      <Part d="M 262 148 C 222 146 196 172 204 214 L 266 222 Z" fill="#3a3530" shadowY={190} />
      {/* passenger cabin */}
      <Part d="M 258 352 L 250 205 C 254 150 292 126 366 122 L 648 122 C 698 124 720 160 728 256 L 732 352 Z"
        fill={body} shadowY={262} hi="M 300 132 L 640 130 L 640 140 L 300 142 Z" />
      {[[296, 404], [424, 544], [566, 694]].map(([a, b], i) => (
        <g key={i}>
          <rect x={a} y={148} width={b - a} height={84} rx={12} fill={C.glass} stroke="#121318" strokeWidth={5} />
          <path d={`M ${a + 14} ${226} L ${a + 46} ${156} L ${a + 64} ${156} L ${a + 32} ${226} Z`} fill="#fff" fillOpacity={0.35} />
        </g>
      ))}
      <Line d="M 414 140 L 414 346" /><Line d="M 556 140 L 556 346" />
      <Line d="M 520 270 L 540 270" w={5} c={C.chrome} /><Line d="M 662 270 L 682 270" w={5} c={C.chrome} />
      {/* windscreen pillar */}
      <Part d="M 726 150 L 742 150 L 780 258 L 728 258 Z" fill={C.glass} w={5} />
      <path d="M 736 170 L 746 170 L 770 240 L 760 240 Z" fill="#fff" fillOpacity={0.4} />
      {/* bonnet */}
      <Part d="M 726 252 L 1104 266 L 1116 350 L 726 352 Z" fill={body} shadowY={318} hi="M 740 256 L 1100 268 L 1100 276 L 740 266 Z" />
      {Array.from({ length: 11 }, (_, i) => <Line key={i} d={`M ${860 + i * 20} 282 L ${858 + i * 20} 330`} w={3} />)}
      {/* chrome belt line */}
      <Line d="M 252 258 L 1108 270" w={6} c={C.chrome} />
      {/* radiator */}
      <Part d="M 1102 232 C 1102 222 1140 222 1140 232 L 1144 356 L 1100 356 Z" fill={C.chrome} w={6} />
      {Array.from({ length: 6 }, (_, i) => <Line key={i} d={`M ${1108 + i * 6} 240 L ${1108 + i * 6} 348`} w={2} />)}
      {/* wings + running board */}
      <Part d="M 192 410 C 196 330 290 300 380 304 C 446 308 478 350 486 402 Z" fill={body} shadowY={372} hi="M 230 330 C 270 312 330 306 380 310 L 380 318 C 330 316 272 322 236 338 Z" />
      <Part d="M 860 404 C 872 312 980 286 1076 296 C 1146 304 1180 344 1188 404 Z" fill={body} shadowY={372} hi="M 900 318 C 950 300 1020 296 1076 302 L 1076 310 C 1020 306 956 310 906 328 Z" />
      <Part d="M 470 394 L 880 394 L 880 410 L 470 410 Z" fill={shade(body, 0.7)} w={5} />
      <Part d="M 1150 382 L 1206 382 L 1206 398 L 1150 398 Z" fill={C.chrome} w={5} />
      {/* headlamp */}
      <circle cx={1136} cy={292} r={34} fill={C.chrome} stroke="#121318" strokeWidth={6} />
      <circle cx={1140} cy={292} r={22} fill={C.lamp} stroke="#121318" strokeWidth={3} />
      {/* pennants */}
      <Line d="M 1062 300 L 1062 196" w={6} c={C.chrome} /><Line d="M 1062 300 L 1062 196" w={2} />
      <Part d={`M 1062 198 L ${1132 + flut} ${214 + flut * 0.3} L 1062 236 Z`} fill={C.red} shadowY={224} w={4} />
      <Wheel x={334} y={G - R} r={R} angle={spin} />
      <Wheel x={1016} y={G - R} r={R} angle={spin} />
    </Frame>
  );
};
