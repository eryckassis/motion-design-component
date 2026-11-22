import assert from "node:assert/strict";
import test from "node:test";
import { fitImage, GRID, gridPosition, ROUTE, sampleRoute, viewSize } from "./model.ts";

test("visits all six stops and closes the route without a position or velocity jump", () => {
  ROUTE.forEach(([column, row], index) => {
    const frame = sampleRoute(index / ROUTE.length);
    const expected = gridPosition(column, row);
    assert.ok(Math.abs(frame.x - expected.x) < 1e-8);
    assert.ok(Math.abs(frame.y - expected.y) < 1e-8);
    assert.ok(Math.hypot(frame.vx, frame.vy) < 1e-8);
    assert.ok(frame.strength < 1e-8);
  });
  assert.deepEqual(sampleRoute(0), sampleRoute(1));
  const beforeWrap = sampleRoute(1 - 1e-6);
  assert.ok(Math.hypot(beforeWrap.x - sampleRoute(0).x, beforeWrap.y - sampleRoute(0).y) < 1e-6);
  assert.ok(Math.hypot(beforeWrap.vx, beforeWrap.vy) < 1e-6);
});

test("the flare peaks at each segment's midpoint and remains bounded", () => {
  for (let segment = 0; segment < ROUTE.length; segment++) {
    const middle = sampleRoute((segment + 0.5) / ROUTE.length);
    assert.ok(Math.abs(middle.strength - 1) < 1e-10);
    assert.ok(Math.hypot(middle.vx, middle.vy) > 0);
  }
  for (let i = 0; i < 1200; i++) {
    const frame = sampleRoute(i / 1200);
    assert.ok(Object.values(frame).every(Number.isFinite));
    assert.ok(frame.strength >= 0 && frame.strength <= 1);
  }
});

test("image fitting preserves aspect ratio and fits portrait and landscape assets", () => {
  for (const [width, height] of [[735, 1041], [736, 920], [736, 1053], [1600, 900]]) {
    const [w, h] = fitImage({ src: "test", alt: "test", width, height });
    assert.ok(w <= GRID.cardWidth && h <= GRID.cardHeight);
    assert.ok(Math.abs(w / h - width / height) < 1e-10);
  }
});

test("responsive framing fits a full card and preserves the viewport aspect", () => {
  for (const [width, height] of [[1920, 1080], [390, 844], [844, 390]]) {
    const view = viewSize(width, height);
    assert.ok(view.width >= GRID.cardWidth + GRID.gap - 1e-8);
    assert.ok(view.height >= GRID.viewHeight);
    assert.ok(Math.abs(view.width / view.height - width / height) < 1e-10);
  }
});
