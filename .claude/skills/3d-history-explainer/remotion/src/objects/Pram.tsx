// 4. 1930s-40s coach-built pram, dark red body, ribbed hood, big thin-spoked wheels (descriptions.md §4)
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, Frame, Line, Part, Wheel } from '../style';

export const PRAM = { w: 700, h: 640 };
export const Pram: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useCurrentFrame(), spin = f * 7 * speed, bob = Math.sin(f * 0.55) * 4 * speed;
  const G = 628, R = 100, red = '#7a1f24';
  return (
    <Frame w={PRAM.w} h={PRAM.h}>
      {/* C-springs and axle bar */}
      <Line d={`M 190 ${G - R} C 150 ${G - R - 40} 170 ${450 + bob} 230 ${440 + bob}`} w={8} />
      <Line d={`M 470 ${G - R} C 510 ${G - R - 40} 490 ${450 + bob} 430 ${440 + bob}`} w={8} />
      <Line d={`M 190 ${G - R} L 470 ${G - R}`} w={7} />
      <g transform={`translate(0 ${bob})`}>
        {/* handle */}
        <Line d="M 540 300 C 590 260 620 200 640 130" w={14} />
        <Line d="M 540 300 C 590 260 620 200 640 130" w={7} c={C.chrome} />
        <Line d="M 626 128 L 672 140" w={18} /><Line d="M 628 128 L 670 139" w={10} c="#3b2a20" />
        {/* body */}
        <Part d="M 96 270 C 104 410 196 452 320 452 C 444 452 536 410 548 270 Z" fill={red} shadowY={380}
          hi="M 120 280 L 530 280 L 526 296 L 124 296 Z" />
        <Line d="M 112 318 C 150 342 490 342 532 318" w={10} c={C.cream} />
        <Line d="M 112 318 C 150 342 490 342 532 318" w={2} />
        {/* hood with ribs */}
        <Part d="M 84 272 C 70 150 170 72 300 66 L 326 272 Z" fill="#1d1e22" shadowY={200} />
        {[0.2, 0.45, 0.7].map((k) => (
          <Line key={k} d={`M 318 270 L ${300 - 230 * Math.cos(k * 1.55)} ${270 - 200 * Math.sin(k * 1.55)}`} w={3} c="#55575e" />
        ))}
        <Line d="M 84 272 L 548 272" w={7} />
      </g>
      <Wheel x={190} y={G - R} r={R} angle={spin} spokes={16} thin />
      <Wheel x={470} y={G - R} r={R} angle={spin} spokes={16} thin />
    </Frame>
  );
};
