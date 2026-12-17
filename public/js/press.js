// The playground shares these controls but has its own navigation.
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const menuLabelScale = .80;
  let press = null;

  function release(e) {
    if (!press || (e?.pointerId != null && e.pointerId !== press.id)) return;
    const {control, motion, label, star} = press;
    press = null;
    control.removeAttribute('data-pressed');
    if (!motion) return;
    const tapped = e?.type === 'pointerup';
    if (label && tapped) {
      // Allow for a late first frame during navigation. Reset after the
      // 110ms label fade, while the 280ms backdrop is still closing.
      motion.finish();
      setTimeout(() => motion.cancel(),200);
      return;
    }
    if (!tapped && (label || star)) {
      // Slide away from any point in the press without jumping to full size.
      const face = label || star;
      const from = getComputedStyle(face).scale;
      motion.cancel();
      face.animate({scale:[from,1]}, {duration:320,easing:'cubic-bezier(.22,.62,.44,1.34)'});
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
    if (calm.matches) return;

    // Shrink the artwork while keeping the full touch target in place.
    const label = control.matches('.menu-open .destinations a') && control.firstElementChild;
    if (label) {
      press.label = label;
      const from = getComputedStyle(label).scale;
      press.motion = label.animate({scale:[from,menuLabelScale]}, {duration:125,easing:'ease-out',fill:'forwards'});
      return;
    }
    const star = control.querySelector('.beacon');
    const point = control.matches('.point') && control.querySelector('i');
    press.star = star || point;
    const row = control.matches('#work h3 a') && control.closest('article');
    const face = press.star || row || control.querySelector('.menu-icon') || control;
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
