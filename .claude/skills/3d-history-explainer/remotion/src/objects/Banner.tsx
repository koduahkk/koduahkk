// 6. Brass flagpole with a long plain red banner, gently waving (descriptions.md §6)
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, Frame, Line, Part } from '../style';

export const BANNER = { w: 380, h: 1200 };
export const Banner: React.FC = () => {
  const f = useCurrentFrame();
  const edge = (x0: number, ph: number) => {
    const pts: string[] = [];
    for (let y = 120; y <= 900; y += 30) pts.push(`${x0 + Math.sin(y / 120 + f * 0.18 + ph) * 10 * ((y - 120) / 780)} ${y}`);
    return pts;
  };
  const L = edge(136, 0), Rr = edge(300, 0.6).reverse();
  const d = `M ${L.join(' L ')} L ${Rr.join(' L ')} Z`;
  const fold = (x: number, ph: number) => `M ${x} 124 ` + Array.from({ length: 26 }, (_, i) => {
    const y = 130 + i * 30; return `L ${x + Math.sin(y / 120 + f * 0.18 + ph) * 12 * ((y - 120) / 780)} ${y}`; }).join(' ');
  return (
    <Frame w={BANNER.w} h={BANNER.h}>
      <Line d="M 124 60 L 124 1194" w={18} /><Line d="M 124 60 L 124 1194" w={10} c="#c9a84a" />
      <Line d="M 120 70 L 120 1190" w={3} c="#fff3c2" o={0.6} />
      <circle cx={124} cy={44} r={20} fill="#d9b85a" stroke="#121318" strokeWidth={6} />
      <Line d="M 124 112 L 316 112" w={14} /><Line d="M 124 112 L 316 112" w={7} c="#c9a84a" />
      <Part d={d} fill={C.red} w={6} />
      <path d={fold(190, 0.3)} fill="none" stroke="#6e0b11" strokeWidth={16} strokeOpacity={0.55} />
      <path d={fold(250, 0.5)} fill="none" stroke="#e23a40" strokeWidth={8} strokeOpacity={0.5} />
    </Frame>
  );
};
