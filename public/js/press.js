// The playground shares these controls but has its own navigation.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let press = null;

  function release(e) {
    if (!press || (e?.pointerId != null && e.pointerId !== press.id)) return;
    const {control, motion, label} = press;
    press = null;
    control.removeAttribute('data-pressed');
    if (!motion) return;
    if (label) {
      // A slide can interrupt the press halfway. Return from the visible
      // scale, while a quick tap still gets the full press.
      const from = e?.type === 'pointerup' ? .70 : getComputedStyle(label).scale;
      motion.cancel();
      label.animate({scale:[from,1]}, {duration:320,easing:'cubic-bezier(.22,.62,.44,1.34)'});
      return;
    }
    if (e?.type !== 'pointerup') {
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
    if (calm.matches) return;

    // Shrink the artwork while keeping the full touch target in place.
    const label = control.matches('.menu-open .destinations a') && control.firstElementChild;
    if (label) {
      press.label = label;
      const from = getComputedStyle(label).scale;
      press.motion = label.animate({scale:[from,.70]}, {duration:125,easing:'ease-out',fill:'forwards'});
      return;
    }
    const star = control.querySelector('.beacon');
    const point = control.matches('.point') && control.querySelector('i');
    const row = control.matches('#work h3 a') && control.closest('article');
    const face = star || point || row || control.querySelector('.menu-icon') || control;
    const scale = star ? .80 : point ? .68 : row ? .98 : control.matches('a') ? .95 : .90;
    press.motion = face.animate({scale:[1,scale]}, {duration:85,easing:'ease-out',fill:'forwards'});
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
