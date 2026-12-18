import React from 'react';
import { Composition } from 'remotion';
import { Limo, LIMO } from './objects/Limo';
import { Touring, TOURING } from './objects/Touring';
import { Truck, TRUCK } from './objects/Truck';
import { Pram, PRAM } from './objects/Pram';
import { Mine, MINE } from './objects/Mine';
import { Banner, BANNER } from './objects/Banner';
import { Van, VAN } from './objects/Van';
import { Lamp, LAMP } from './objects/Lamp';
import { Reel } from './Reel';

// one composition per object; transparent background; durations are loop lengths (or the one-off animation)
const list = [
  ['limo', Limo, LIMO, 30], ['touring', Touring, TOURING, 30], ['truck', Truck, TRUCK, 30], ['pram', Pram, PRAM, 46],
  ['mine', Mine, MINE, 36], ['banner', Banner, BANNER, 70], ['van', Van, VAN, 45], ['lamp', Lamp, LAMP, 40],
] as const;

export const Root: React.FC = () => (
  <>
    {list.map(([id, Comp, size, dur]) => (
      <Composition key={id} id={id} component={Comp as React.FC} width={size.w} height={size.h} fps={30} durationInFrames={dur} />
    ))}
    <Composition id="reel" component={Reel} width={1920} height={1080} fps={30} durationInFrames={150} />
  </>
);
