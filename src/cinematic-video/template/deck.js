// Entry: the scene order and the transitions between scenes. "fade" is built in.
import { boot, blueprint } from '@cdeck';
import { opening } from './scenes/opening.js';
import { world } from './scenes/world.js';

boot({
  scenes: [opening, world],
  transitions: { blueprint },
  portrait: true, // every scene has a layout for the tall (9:16) frame
});
