// Demo reel: every made-in-code object animating on paper, labelled (a check sheet, not a shot)
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Limo, LIMO } from './objects/Limo';
import { Touring, TOURING } from './objects/Touring';
import { Truck, TRUCK } from './objects/Truck';
import { Pram, PRAM } from './objects/Pram';
import { Mine, MINE } from './objects/Mine';
import { Banner, BANNER } from './objects/Banner';
import { Van, VAN } from './objects/Van';
import { Lamp, LAMP } from './objects/Lamp';

const cells: [string, React.FC, { w: number; h: number }][] = [
  ['Limousine', Limo, LIMO], ['Touring car', Touring, TOURING], ['Army truck', Truck, TRUCK], ['Pram', Pram, PRAM],
  ['Buried mine', Mine, MINE], ['Parade banner', Banner, BANNER], ['Van, doors open', Van, VAN], ['Garage lamp', Lamp, LAMP],
];
export const Reel: React.FC = () => (
  <AbsoluteFill style={{ background: '#e9e3d4' }}>
    {cells.map(([name, Comp, s], i) => {
      const cw = 480, ch = 470, k = Math.min((cw - 40) / s.w, (ch - 90) / s.h);
      const x = (i % 4) * cw, y = Math.floor(i / 4) * (ch + 70) + 40;
      return (
        <div key={name} style={{ position: 'absolute', left: x, top: y, width: cw, height: ch }}>
          <div style={{ position: 'absolute', left: (cw - s.w * k) / 2, top: (ch - 60 - s.h * k) / 2 + 10,
            width: s.w, height: s.h, transform: `scale(${k})`, transformOrigin: '0 0' }}><Comp /></div>
          <div style={{ position: 'absolute', bottom: 0, width: cw, textAlign: 'center', fontFamily: 'sans-serif',
            fontWeight: 700, fontSize: 30, color: '#121318', letterSpacing: 1 }}>{name.toUpperCase()}</div>
        </div>
      );
    })}
  </AbsoluteFill>
);
