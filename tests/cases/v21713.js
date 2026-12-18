// v2.17.13: shapes on the easel: the Shapes tool's tray; a shape tapped in it floats in the middle (moved, stretched by
// a corner, slanted by a pill, turned by ↻, taken away by ✕); a tap on the page puts it down (Undo takes it back); a
// drag on the page draws one that size; a line has two ends; Save puts a floating shape down first
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  const errs = watchErrors(w);
  const click = async (el, ms = 200) => { el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await wait(ms); return el; };
  L.go('easel', {});
  await wait(700);
  const cv = d.querySelector('.ez-cv'), g = cv.getContext('2d');
  const px = (x, y) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3).join(',');
  const paper = px(5, 5);
  const cr = () => cv.getBoundingClientRect();
  const scr = (x, y) => { const r = cr(); return [r.left + (x / 600) * r.width, r.top + (y / 780) * r.height]; };
  const pe = (t, el, x, y, id = 3) => el.dispatchEvent(new w.PointerEvent(t, { pointerId: id, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const tray = () => d.querySelector('.ez-box.shapes .ez-tray');
  ok('no tray until Shapes is picked', !tray() && !!d.querySelector('.ez-tools [data-t=shape]'));
  await click(d.querySelector('.ez-tools [data-t=shape]'));
  ok('Shapes: its tray pops up (7 shapes, outline or filled)', !!tray() && tray().querySelectorAll('[data-act=ezshape]').length === 7 && tray().querySelectorAll('[data-act=ezsolid]').length === 2);
  await click(d.querySelector('.ez-c[data-c="#3d7be0"]'));
  await click(tray().querySelector('[data-k=rect]'));
  const live = () => d.querySelector('.ez-live');
  ok('a rectangle floats in the middle with its handles (4 corners, 2 slant pills, ↻, ✕), not on the page yet', live().querySelectorAll('[data-h^=c]').length === 4 && !!live().querySelector('[data-h=sx]') && !!live().querySelector('[data-h=sy]') && !!live().querySelector('[data-h=rot]') && !!live().querySelector('[data-h=x]') && px(300, 360) === paper);
  // move it: drag the body from the middle 100 units right
  const hold = (h, from, to) => { const el = live().querySelector(`[data-h="${h}"]`), a = scr(...from), b = scr(...to); pe('pointerdown', el, a[0], a[1]); pe('pointermove', w, b[0], b[1]); pe('pointerup', w, b[0], b[1]); };
  hold('move', [300, 360], [400, 360]);
  const box = () => { const r = live().querySelector('[data-h=move]').getBoundingClientRect(), c = cr(); return [((r.left - c.left) / c.width) * 600, ((r.right - c.left) / c.width) * 600]; };
  let bx = box();
  ok('dragged: moved (its middle now at 400)', Math.abs((bx[0] + bx[1]) / 2 - 400) < 10, bx.map(Math.round).join('–'));
  // a corner pulled out: wider
  hold('c1', [510, 250], [560, 250]);
  bx = box();
  ok('a corner pulled out: wider', bx[1] - bx[0] > 300, Math.round(bx[1] - bx[0]));
  // slanted by the top pill
  const t0 = live().querySelector('[data-h=sx]').getAttribute('transform');
  hold('sx', [400, 250], [460, 250]);
  ok('the top pill: slanted', live().querySelector('[data-h=sx]').getAttribute('transform') !== t0 && Math.abs(+live().querySelector('[data-h=move]').getAttribute('transform').match(/matrix\(([^)]*)\)/)[1].split(' ')[2]) > 0.2);
  // ✕ takes it away
  await click(tray().querySelector('[data-k=circle]'));
  ok('another shape from the tray: the rectangle goes onto the page, the circle floats', px(400, 360) !== paper && !!live().querySelector('[data-h=move]'));
  const xb = live().querySelector('[data-h=x]'), xr = xb.getBoundingClientRect();
  pe('pointerdown', xb, xr.left + xr.width / 2, xr.top + xr.height / 2);
  ok('✕: the circle taken away', !live().querySelector('[data-h]'));
  // Undo takes the rectangle back
  await click(d.querySelector('[data-act=ezundo]'));
  ok('Undo: the rectangle off the page', px(400, 360) === paper);
  // a drag on the page draws one (a heart, outline)
  await click(tray().querySelector('[data-act=ezsolid][data-f="0"]'));
  await click(tray().querySelector('[data-k=heart]'));
  await click(d.querySelector('[data-act=ezundo]')); // (the floating one away)
  const a = scr(150, 500), b = scr(350, 700);
  pe('pointerdown', cv, a[0], a[1]); pe('pointermove', cv, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pe('pointermove', cv, b[0], b[1]); pe('pointerup', cv, b[0], b[1]);
  ok('a drag on the page: a heart that size floats there', !!live().querySelector('[data-h=move]') && live().querySelector('[data-h=move]').getAttribute('fill') === 'transparent');
  pe('pointerdown', cv, scr(50, 50)[0], scr(50, 50)[1]); pe('pointerup', cv, scr(50, 50)[0], scr(50, 50)[1]);
  ok('a tap on the page: put down (an outline: its middle still paper)', !live().querySelector('[data-h]') && px(250, 610) === paper);
  // a line: two ends
  await click(tray().querySelector('[data-k=line]'));
  ok('a line: a handle at each end, no corners', !!live().querySelector('[data-h=p1]') && !!live().querySelector('[data-h=p2]') && !live().querySelector('[data-h=c0]'));
  hold('p2', [410, 250], [500, 150]);
  await click(d.querySelector('.ez-tools [data-t=marker]'));
  ok('another tool: the line goes onto the page, the tray goes', !live().querySelector('[data-h]') && !tray() && px(495, 155) !== paper);
  // Save with a shape floating: it goes onto the page first
  await click(d.querySelector('.ez-tools [data-t=shape]'));
  await click(tray().querySelector('[data-k=star]'));
  const n0 = L.scrap.pages().length;
  await click(d.querySelector('[data-act=ezbook]'), 400);
  ok('📒 Save: the floating star put down and saved', !live().querySelector('[data-h]') && px(300, 360) !== paper && L.scrap.pages().length === n0 + 1);
  // (v2.17.15) the tray changed in place (not drawn again: it popped up again each tap); Shapes again closes it
  const tr0 = tray();
  await click(tray().querySelector('[data-k=heart]'));
  await click(tray().querySelector('[data-act=ezsolid][data-f="1"]'));
  ok('a shape or outline/filled tapped: the same tray, changed in place', tray() === tr0 && tray().querySelector('[data-k=heart]').classList.contains('on') && tray().querySelector('[data-act=ezsolid][data-f="1"]').classList.contains('on'));
  await click(d.querySelector('.ez-tools [data-t=shape]'));
  ok('Shapes tapped again: the tray closes, the shape put down, back to the tool before (the marker)', !tray() && !live().querySelector('[data-h]') && d.querySelector('.ez-tools [data-t=marker]').classList.contains('on') && !d.querySelector('.ez-tools [data-t=shape]').classList.contains('on'));
  await click(d.querySelector('.ez-tools [data-t=shape]'));
  ok('…and again: open', !!tray());
  ok('the page no wider than the screen', d.documentElement.scrollWidth <= w.innerWidth);
  ok('no errors', !errs.length, errs.join(' | '));
  done();
})();
