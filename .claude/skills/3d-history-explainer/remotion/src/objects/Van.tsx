// 7. 1930s delivery van seen from behind, back doors swinging open on a dark interior (descriptions.md §7)
import React from 'react';
import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { C, Frame, Line, Part, INK } from '../style';

export const VAN = { w: 960, h: 820 };
export const Van: React.FC = () => {
  const f = useCurrentFrame();
  const open = interpolate(f, [5, 35], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const brown = '#4a3426';
  const door = (side: number) => {           // a door hinged at the body edge, swung outwards by `open`
    const hx = side < 0 ? 230 : 730, w = 250 * (1 - open * 0.72), sx = hx + side * -1 * 0 ;
    const x2 = side < 0 ? hx + (250 - 0) * (1 - open) - open * 140 : hx - 250 * (1 - open) + open * 140;
    const skew = open * 26;
    const d = side < 0
      ? `M ${hx} 170 L ${x2} ${170 + skew} L ${x2} ${650 - skew} L ${hx} 650 Z`
      : `M ${hx} 170 L ${x2} ${170 + skew} L ${x2} ${650 - skew} L ${hx} 650 Z`;
    return <Part key={side} d={d} fill={open > 0.5 ? '#3a291e' : brown} shadowY={500} w={6} />;
    void w; void sx;
  };
  return (
    <Frame w={VAN.w} h={VAN.h}>
      <circle cx={260} cy={720} r={70} fill={C.tyre} stroke={INK} strokeWidth={7} />
      <circle cx={700} cy={720} r={70} fill={C.tyre} stroke={INK} strokeWidth={7} />
      <Part d="M 200 690 L 200 150 C 200 108 230 90 270 90 L 690 90 C 730 90 760 108 760 150 L 760 690 Z" fill={brown} shadowY={560}
        hi="M 220 112 L 740 112 L 740 124 L 220 124 Z" />
      {/* interior */}
      <path d="M 232 168 L 728 168 L 728 652 L 232 652 Z" fill="#141210" stroke={INK} strokeWidth={6} />
      <path d="M 300 230 L 660 230 L 728 652 L 232 652 Z" fill="#1d1916" />
      {[0, 1, 2, 3].map((i) => <Line key={i} d={`M ${300 + i * 120} 232 L ${232 + i * 165} 650`} w={2} c="#2c2621" />)}
      <ellipse cx={360} cy={470} rx={78} ry={52} fill="#8b7a55" stroke={INK} strokeWidth={5} />
      <ellipse cx={450} cy={440} rx={66} ry={46} fill="#7a6a49" stroke={INK} strokeWidth={5} />
      <Line d="M 330 452 L 390 488" w={3} />
      {door(-1)}{door(1)}
      <Part d="M 180 690 L 780 690 L 780 716 L 180 716 Z" fill="#26282a" w={5} />
      <circle cx={212} cy={668} r={13} fill="#a8161f" stroke={INK} strokeWidth={4} />
      <circle cx={748} cy={668} r={13} fill="#a8161f" stroke={INK} strokeWidth={4} />
    </Frame>
  );
};
