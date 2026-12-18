// (a helper for a touch check driven from outside: the easel with a rectangle floating, then it waits)
(async () => {
  fixture();
  const { w, d, L } = await openGame();
  L.go('easel', {});
  await wait(700);
  d.querySelector('.ez-tools [data-t=shape]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(200);
  d.querySelector('.ez-tray [data-k=rect]').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await wait(300);
  top.document.title = 'ready';
  await wait(60000);
  done();
})();
