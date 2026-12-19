// The playground shares these controls but has its own navigation.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let press = null;

  function release(e) {
    if (!press || (e?.pointerId != null && e.pointerId !== press.id)) return;
    const {control, motion, star} = press;
    press = null;
    control.removeAttribute('data-pressed');
    if (!motion) return;
    const tapped = e?.type === 'pointerup';
    if (!tapped && star) {
      // Slide away from any point in the press without jumping to full size.
      const from = getComputedStyle(star).scale;
      motion.cancel();
      star.animate({scale:[from,1]}, {duration:320,easing:'cubic-bezier(.22,.62,.44,1.34)'});
      return;
    }
    if (!tapped) {
      motion.cancel();
      return;
    }
    // Even a very short tap should show the press before it springs back.
    motion.effect.updateTiming({easing:'ease-in'});
    motion.finish();
    motion.updatePlaybackRate(-.5);
    motion.play();
  }

  document.addEventListener('pointerdown', e => {
    release();
    if (e.pointerType === 'mouse' || !e.isPrimary || e.button !== 0) return;
    const control = e.target.closest('a[href],button:enabled,.caption label');
    if (!control) return;
    control.setAttribute('data-pressed','');
    press = {id:e.pointerId, control};
    // Scaling an SVG spine moves its hit area between touchstart and click.
    if (calm.matches || control.matches('#site-nav a, .stack a')) return;

    // Shrink the artwork while keeping the full touch target in place.
    const star = control.querySelector('.beacon');
    // Keep the text still when a touch lands on a star's label.
    const point = control.closest('.node')?.querySelector('.point i');
    press.star = star || point;
    const row = control.matches('#work h3 a') && control.closest('article');
    const face = press.star || row || control;
    const scale = star ? .80 : point ? .68 : row ? .98 : control.matches('a') ? .95 : .90;
    const from = press.star ? getComputedStyle(face).scale : 1;
    press.motion = face.animate({scale:[from,scale]}, {duration:85,easing:'ease-out',fill:'forwards'});
  }, {capture:true, passive:true});

  // Touch pointers stay captured by the original target even after sliding off.
  document.addEventListener('pointermove', e => {
    if (!press || e.pointerId !== press.id) return;
    if (!press.control.contains(document.elementFromPoint(e.clientX,e.clientY))) release();
  }, {capture:true, passive:true});
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(type,release,true);
  }
  document.addEventListener('contextmenu', e => {
    if (e.target.closest('.north') && (e.pointerType === 'touch' || press?.control.matches('.north'))) {
      e.preventDefault();
    } else release();
  });
  document.addEventListener('visibilitychange', () => release());
  addEventListener('blur', () => release());
  addEventListener('pagehide', () => release());
}
