// 3. Army cargo truck, canvas tilt on hoops, twin rear wheels (descriptions.md §3)
import React from 'react';
import { useCurrentFrame } from 'remotion';
import { C, Frame, Line, Part, Wheel, shade } from '../style';

export const TRUCK = { w: 1280, h: 560 };
export const Truck: React.FC<{ speed?: number }> = ({ speed = 1 }) => {
  const f = useCurrentFrame(), spin = f * 11 * speed, rip = Math.sin(f * 0.5) * 3;
  const G = 540, R = 78, body = C.army, canvas = '#6e6a52';
  const tilt = `M 120 360 L 120 ${150 + rip} C 120 118 140 104 172 104 L 742 ${104 - rip} C 776 104 796 118 796 150 L 796 360 Z`;
  return (
    <Frame w={TRUCK.w} h={TRUCK.h}>
      <Part d={tilt} fill={canvas} shadowY={260} hi="M 150 112 L 760 112 L 760 124 L 150 124 Z" />
      {[250, 380, 510, 640].map((x) => <Line key={x} d={`M ${x} 108 C ${x + 4} 200 ${x - 4} 280 ${x} 356`} w={4} c={shade(canvas, 0.55)} />)}
      <Line d="M 140 330 L 780 330" w={3} />
      <Part d="M 104 356 L 812 356 L 812 420 L 104 420 Z" fill={body} shadowY={392} />
      {[220, 360, 500, 640].map((x) => <Line key={x} d={`M ${x} 360 L ${x} 416`} w={3} />)}
      <Part d="M 820 420 L 820 214 C 820 180 846 164 880 164 L 1010 164 C 1046 166 1060 196 1064 236 L 1070 420 Z" fill={body} shadowY={330}
        hi="M 836 200 C 840 180 860 172 880 172 L 1000 172 L 1000 182 L 880 182 C 864 182 848 190 846 204 Z" />
      <rect x={872} y={196} width={150} height={92} rx={10} fill={C.glass} stroke="#121318" strokeWidth={5} />
      <Line d="M 946 196 L 946 288" w={5} />
      <path d="M 886 280 L 918 204 L 936 204 L 904 280 Z" fill="#fff" fillOpacity={0.3} />
      <Part d="M 1060 270 L 1206 278 L 1214 420 L 1064 420 Z" fill={body} shadowY={360} />
      <Part d="M 1200 262 L 1236 262 L 1240 424 L 1200 424 Z" fill={shade(body, 0.75)} w={6} />
      {Array.from({ length: 7 }, (_, i) => <Line key={i} d={`M 1206 ${276 + i * 20} L 1234 ${276 + i * 20}`} w={3} />)}
      <Part d="M 1010 428 C 1020 350 1090 326 1150 332 C 1210 338 1240 380 1244 428 Z" fill={body} shadowY={396} />
      <Part d="M 260 430 C 264 360 330 336 400 336 C 470 336 524 360 530 430 Z" fill={shade(body, 0.85)} shadowY={400} />
      <Part d="M 96 420 L 1250 420 L 1250 438 L 96 438 Z" fill="#26282a" w={5} />
      <circle cx={1236} cy={300} r={22} fill={C.chrome} stroke="#121318" strokeWidth={5} />
      <Wheel x={410} y={G - R} r={R} angle={spin} spokes={8} hub="#5a5e56" />
      <Wheel x={300} y={G - R} r={R} angle={spin + 20} spokes={8} hub="#5a5e56" />
      <Wheel x={1130} y={G - R} r={R} angle={spin} spokes={8} hub="#5a5e56" />
    </Frame>
  );
};
