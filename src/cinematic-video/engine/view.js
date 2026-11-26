// The logical stage: scenes and text are authored on a fixed canvas that is fitted (contain) into the
// real window: 1920x1080, or 1080x1920 on a tall window when the deck has portrait layouts. On other
// aspect ratios the visible bounds extend past the logical frame.

export const LOGICAL_W = 1920;
export const LOGICAL_H = 1080;

// tallStage: the deck's scenes have portrait layouts (they read view.portrait when they are created).
export function createView({ tallStage = false } = {}) {
  const view = {
    w: LOGICAL_W, h: LOGICAL_H, portrait: false,
    scale: 1, pxW: LOGICAL_W, pxH: LOGICAL_H,
    x0: 0, y0: 0, x1: LOGICAL_W, y1: LOGICAL_H,
    resize(pxW, pxH) {
      view.pxW = pxW;
      view.pxH = pxH;
      view.portrait = tallStage && pxH > pxW;
      view.w = view.portrait ? LOGICAL_H : LOGICAL_W;
      view.h = view.portrait ? LOGICAL_W : LOGICAL_H;
      view.scale = Math.min(pxW / view.w, pxH / view.h);
      const halfW = pxW / view.scale / 2;
      const halfH = pxH / view.scale / 2;
      view.x0 = view.w / 2 - halfW;
      view.x1 = view.w / 2 + halfW;
      view.y0 = view.h / 2 - halfH;
      view.y1 = view.h / 2 + halfH;
    },
    // Logical pixels -> clip space (-1..1, y up).
    toClip(x, y) {
      return [((x - view.x0) / (view.x1 - view.x0)) * 2 - 1, 1 - ((y - view.y0) / (view.y1 - view.y0)) * 2];
    },
    fromClip(cx, cy) {
      return [view.x0 + ((cx + 1) / 2) * (view.x1 - view.x0), view.y0 + ((1 - cy) / 2) * (view.y1 - view.y0)];
    },
  };
  return view;
}
