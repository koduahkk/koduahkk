// 8. Industrial enamel garage lamp that flickers on (descriptions.md §8)
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, Frame, Line, Part } from '../style';

export const LAMP = { w: 560, h: 860 };
const ON = (f: number) => (f >= 11 && f <= 13) || (f >= 18 && f <= 19) || f >= 25;
export const Lamp: React.FC = () => {
  const f = useCurrentFrame(), on = ON(f);
  return (
    <Frame w={LAMP.w} h={LAMP.h}>
      <defs>
        <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={C.lamp} stopOpacity={0.55} /><stop offset="1" stopColor={C.lamp} stopOpacity={0} />
        </linearGradient>
      </defs>
      {on && <path d="M 170 240 L 390 240 L 548 860 L 12 860 Z" fill="url(#cone)" />}
      <Line d="M 280 0 L 280 140" w={12} /><Line d="M 280 0 L 280 140" w={5} c="#4a4d52" />
      <Part d="M 150 238 C 158 170 214 138 280 136 C 346 138 402 170 410 238 Z" fill="#2f4a3a" shadowY={200}
        hi="M 200 170 C 230 150 260 144 280 144 L 280 152 C 256 152 230 160 206 178 Z" />
      <ellipse cx={280} cy={238} rx={130} ry={18} fill={on ? '#ffffff' : '#9a9a92'} stroke="#121318" strokeWidth={6} />
      <circle cx={280} cy={246} r={28} fill={on ? C.lamp : '#55554f'} stroke="#121318" strokeWidth={4} filter={on ? 'url(#glow)' : undefined} />
    </Frame>
  );
};
