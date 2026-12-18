// 5. Buried anti-tank mine in a road cut-away, pulsing red ring (descriptions.md §5)
import React from 'react';
import { useCurrentFrame, random } from 'remotion';
import { C, Frame, Line, Part, INK } from '../style';

export const MINE = { w: 3200, h: 700 };  // wide: it is the whole front face of the road cut-away
export const Mine: React.FC = () => {
  const f = useCurrentFrame();
  const pulse = 150 + 12 * Math.sin(f * 0.35), X = MINE.w / 2 - 700;  // mine drawn around x=700, shifted to the centre
  const stones = Array.from({ length: 160 }, (_, i) => ({ x: random(`sx${i}`) * MINE.w, y: 380 + random(`sy${i}`) * 310,
    r: 6 + random(`sr${i}`) * 16, c: ['#8a7a66', '#5d4a3a', '#9b8b74'][i % 3] }));
  const grit = Array.from({ length: 360 }, (_, i) => ({ x: random(`gx${i}`) * MINE.w, y: 246 + random(`gy${i}`) * 108, r: 2 + random(`gr${i}`) * 4 }));
  return (
    <Frame w={MINE.w} h={MINE.h}>
      <Part d="M 0 360 L 3200 360 L 3200 700 L 0 700 Z" fill="#6b4a32" shadowY={520} w={0} />
      {stones.map((s, i) => <ellipse key={i} cx={s.x} cy={s.y} rx={s.r * 1.3} ry={s.r} fill={s.c} stroke={INK} strokeWidth={3} />)}
      <Part d="M 0 240 L 3200 240 L 3200 362 L 0 362 Z" fill="#8a7f6c" w={0} />
      {grit.map((g, i) => <circle key={i} cx={g.x} cy={g.y} r={g.r} fill={i % 2 ? '#6d6455' : '#b2a68e'} />)}
      <Part d="M -10 196 L 3210 196 L 3210 242 L -10 242 Z" fill="#2f3136" w={6} hi="M -10 196 L 3210 196 L 3210 204 L -10 204 Z" />
      <Line d="M 0 362 L 3200 362" w={6} />
      {/* the mine */}
      <g transform={`translate(${X} 0)`}>
      <Part d="M 590 290 C 590 270 810 270 810 290 L 816 330 C 816 352 584 352 584 330 Z" fill={C.olive} shadowY={318}
        hi="M 600 284 C 640 276 760 276 800 284 L 800 292 C 760 284 640 284 600 292 Z" />
      {Array.from({ length: 9 }, (_, i) => <Line key={i} d={`M ${616 + i * 21} 282 L ${618 + i * 21} 298`} w={3} />)}
      <Part d="M 664 268 L 736 268 L 742 284 L 658 284 Z" fill="#3c3f2a" w={5} />
      {/* falling grit */}
      {[0, 1, 2, 3].map((i) => { const y = 246 + ((f * 3 + i * 27) % 40); return <circle key={i} cx={672 + i * 18} cy={y} r={3} fill="#b2a68e" />; })}
      <circle cx={700} cy={308} r={pulse} fill="none" stroke="#ff2a3a" strokeWidth={14} filter="url(#glow)" />
      <circle cx={700} cy={308} r={pulse} fill="none" stroke="#ff2a3a" strokeWidth={8} />
      </g>
    </Frame>
  );
};
