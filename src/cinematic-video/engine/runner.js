// One runner per scene: owns the scene instance, its beat state and its GPU memory.

import { createState, resetState, stepState } from './state.js';

export class Runner {
  constructor(def, index, ctx) {
    this.def = def;
    this.index = index;
    this.ctx = ctx;
    this.s = createState(def.beats, { mouse: ctx.mouse, view: ctx.view });
    this.inst = null;
    this.ready = false;
    this.parked = false;
    this.warm = false;
  }

  // Build the scene once. Targets created during create()/init() are tagged as this scene's, so they
  // can be parked while the scene is far from the current one.
  init() {
    this.pending ??= this.build();
    return this.pending;
  }

  async build() {
    const { gfx } = this.ctx;
    gfx.owner = this;
    try {
      this.inst = this.def.create(this.ctx);
      if (this.inst.init) await this.inst.init();
    } finally {
      gfx.owner = null;
    }
    this.ready = true;
  }

  park(parked) {
    if (!this.ready || this.parked === parked) return;
    this.parked = parked;
    this.ctx.gfx.park(this, parked);
    if (!parked && this.inst.resize) this.inst.resize();
  }

  reset(beat = 0, settled = false) {
    resetState(this.s, beat, settled);
  }

  enter() {
    if (this.inst.enter) this.inst.enter(this.s);
  }

  step(dt) {
    stepState(this.s, this.def.beats, dt);
    this.inst.update(this.s);
  }

  render(target) {
    this.inst.render(target, this.s);
  }
}
