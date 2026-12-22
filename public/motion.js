// How screens, pictures and menus move. One place for all of it, so everything in the app moves the same way.
// With "remove animations" on in Android, everything here happens at once instead.
globalThis.Motion = (() => {
  const off = matchMedia('(prefers-reduced-motion:reduce)'), EASE = 'cubic-bezier(.2,.8,.2,1)', app = document.querySelector('#app');
  const box = r => { const a = app.getBoundingClientRect(); return { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height }; };
  const run = (e, k, ms, o) => !e || off.matches ? Promise.resolve() : e.animate(k, { duration: ms, easing: EASE, ...o }).finished.then(() => {}, () => {});
  const sides = e => [...e.querySelectorAll('.row,.ring')].map(x => [x, x.scrollLeft]);
  // Takes what is on screen now out of the page and keeps it visible, so it can leave while the new screen arrives
  function ghost(el) {
    app.querySelectorAll(`.ghost[data-of="${el.id}"]`).forEach(g => g.remove()); if (off.matches || !el.childNodes.length) return null;
    const r = box(el.getBoundingClientRect()), y = el.scrollTop, rows = sides(el), g = document.createElement('div'), i = document.createElement('div'); g.className = 'ghost'; g.dataset.of = el.id; g.inert = true; g.setAttribute('aria-hidden', true);
    g.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;z-index:${getComputedStyle(el).zIndex}`; i.style.cssText = `height:100%;transform:translateY(${-y}px)`; i.append(...el.childNodes); g.append(i); el.after(g); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); rows.forEach(([x, l]) => { x.scrollLeft = l; }); setTimeout(() => g.remove(), 900); return g;
  }
  const away = (g, to, ms = 160) => g && run(g, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to }], ms, { fill: 'forwards' }).then(() => g.remove());
  // From one screen to another. dir: 1 goes deeper, -1 goes back, 0 stays at the same level
  function scene(el, html, dir = 0, inner) {
    const g = ghost(el); el.innerHTML = html; if (off.matches) return; const x = dir * 34, e = inner ? el.firstElementChild : el;
    run(e, [{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: 'none' }], dir ? 260 : 200); away(g, `translateX(${-x * .8}px)`, dir ? 150 : 170);
  }
  // Draws the same screen again. Pictures already shown are moved over instead of loaded again, so nothing blinks,
  // and files that changed place glide there.
  function swap(el, html, glide) {
    const t = document.createElement('template'); t.innerHTML = html; const have = new Map(), A = glide && !off.matches ? seen(el) : null; for (const i of el.querySelectorAll('img')) { const s = i.getAttribute('src'); s && have.set(s, [...(have.get(s) || []), i]); }
    for (const n of t.content.querySelectorAll('img')) { const o = have.get(n.getAttribute('src'))?.shift(); if (!o) continue; const inn = o.classList.contains('in'); o.className = n.className; if (inn) o.classList.add('in'); o.id = n.id; o.style.cssText = n.style.cssText; n.replaceWith(o); }
    el.replaceChildren(t.content); if (!A) return; return () => { // call once the scroll position is right
      const B = seen(el); if (!A.size || A.size === B.size && [...A.keys()].every(k => B.has(k) && Math.abs(A.get(k).r.top - B.get(k).r.top) < 1 && Math.abs(A.get(k).r.left - B.get(k).r.left) < 1)) return; let same = 0; for (const k of B.keys()) same += A.has(k); if (!same) return;
      for (const [k, b] of B) { const a = A.get(k); if (!a) { run(b.e, [{ opacity: 0 }, { opacity: 1 }], 240); continue; } const dx = a.r.left - b.r.left, dy = a.r.top - b.r.top; if (dx || dy) run(b.e, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], 280); }
      for (const [k, a] of A) if (!B.has(k) && !el.querySelector(`[data-long="${k}"]`)) { const r = box(a.r), e = a.e; e.removeAttribute('data-long'); e.removeAttribute('data-a'); e.inert = true; e.classList.add('ghost'); e.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; el.after(e); run(e, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.8)' }], 180, { fill: 'forwards' }).then(() => e.remove()); }
    };
  }
  function seen(el) { const m = new Map(), v = el.getBoundingClientRect(); for (const e of el.querySelectorAll('[data-long]')) { const r = e.getBoundingClientRect(); if (r.bottom < v.top) continue; if (r.top > v.bottom || m.size > 60) break; m.set(e.dataset.long, { e, r }); } return m; }
  // A picture flies from one place to another and changes shape on the way
  function fly(node, a, b, ra = 0, rb = 0, ms = 280, z = 6) {
    if (off.matches) return Promise.resolve(); const d = document.createElement('div'); d.className = 'fly'; d.style.zIndex = z; d.append(node); app.append(d); const k = (r, c) => ({ left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px', borderRadius: c + 'px' }); Object.assign(d.style, k(b, rb));
    return run(d, [k(a, ra), k(b, rb)], ms).then(() => d);
  }
  // Pages that lie on top of everything: they rise when opened and sink when closed
  const rise = el => run(el, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], 280), fade = (el, ms = 200) => run(el, [{ opacity: 0 }, { opacity: 1 }], ms);
  function bye(el, how) { const bg = getComputedStyle(el).backgroundColor, g = ghost(el); if (!g) return; g.style.background = bg; away(g, how || 'translateY(34px)', 200); }
  const open = (el, x, y) => { const R = Math.hypot(Math.max(x, app.clientWidth - x), Math.max(y, app.clientHeight - y)); return run(el, [{ clipPath: `circle(28px at ${x}px ${y}px)` }, { clipPath: `circle(${R}px at ${x}px ${y}px)` }], 380, { easing: 'cubic-bezier(.4,0,.2,1)' }); };
  return { get off() { return off.matches; }, run, ghost, scene, swap, fly, rise, fade, bye, open, box, away };
})();
