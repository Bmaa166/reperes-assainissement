/* Revenir : reprendre une lecture, partager une page, l'épingler sur Pinterest.
   Rien n'est envoyé : tout reste dans ce navigateur (localStorage). Aucune fenêtre surgissante, aucune notification.
   Réglages par attributs du script : data-pin="1" (bouton Pinterest), data-haut="1" (boutons sous le titre de
   toute page, fiches produits comprises), data-lang="en" (textes anglais). */
(function () {
  var me = document.currentScript, cfg = (me && me.dataset) || {};
  var V = (me && me.src.split('?')[1]) || 'v=1';
  var EN = cfg.lang === 'en' || /^en/.test(document.documentElement.lang || '') && cfg.lang !== 'fr';
  var T = EN ? {
    share: 'Share', pin: 'Save on Pinterest', copied: 'Link copied', copy: 'Copy the link',
    endQ: 'Useful page? Keep it or pass it on:', resume: 'Pick up where you left off:', close: 'Close'
  } : {
    share: 'Partager', pin: 'Épingler sur Pinterest', copied: 'Lien copié', copy: 'Copier le lien',
    endQ: 'Page utile ? Gardez-la ou faites-la suivre :', resume: 'Reprendre votre lecture :', close: 'Fermer'
  };
  var KEY = 'rv-last', SEEN = 'rv-seen', MIN = 30 * 60 * 1000, MAX = 30 * 24 * 3600 * 1000;
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt) n.textContent = txt; return n; }
  function meta(p) { var m = document.querySelector('meta[property="' + p + '"], meta[name="' + p + '"]'); return m ? m.getAttribute('content') : ''; }

  var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/revenir.css?' + V; document.head.appendChild(css);

  function ready() {
    var main = document.querySelector('main') || document.querySelector('article') || document.body;
    var h1 = main.querySelector('h1'), path = location.pathname;
    var url = location.origin + path;
    var titre = ((h1 && h1.textContent) || document.title || '').replace(/\s+/g, ' ').trim().slice(0, 110);
    /* Une page « à lire » : pas l'accueil, un titre, assez de texte. */
    var page = path !== '/' && !/^\/(en|de|es|it|pt|nl)\/?$/.test(path) && !!h1 && !document.querySelector('meta[name="robots"][content*="noindex"]');
    var lecture = page && main.innerText.length > 2500;

    /* 1. Reprendre la lecture : seulement au retour (plus de 30 min après), une seule fois, sur une autre page. */
    var last = get(KEY), now = Date.now();
    if (last && last.u !== path && now - last.at > MIN && now - last.at < MAX && get(SEEN) !== last.at) {
      set(SEEN, last.at);
      var bar = el('div', 'rv-resume'), a = el('a', 'rv-resume-a'), x = el('button', 'rv-x', '×');
      bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', T.resume);
      a.href = last.u + (last.y ? '#rv' : ''); a.appendChild(el('span', 'rv-resume-k', T.resume)); a.appendChild(el('strong', '', last.t));
      a.onclick = function () { try { sessionStorage.setItem('rv-y', String(last.y || 0)); } catch (e) {} };
      x.type = 'button'; x.setAttribute('aria-label', T.close); x.onclick = function () { bar.remove(); };
      bar.appendChild(a); bar.appendChild(x); document.body.appendChild(bar);
      /* Jamais par-dessus un bandeau de cookies : on attend qu'il soit fermé (2 min au plus). */
      var libre = function () {
        var c = document.querySelectorAll('[class*="cookie" i], [id*="cookie" i], [class*="consent" i], [id*="consent" i], [class*="rgpd" i]');
        for (var i = 0; i < c.length; i++) {
          var n = c[i], r = n.getBoundingClientRect();
          if (n === bar || bar.contains(n) || !n.getClientRects().length || r.height < 30) continue;
          var pos = getComputedStyle(n).position;
          if ((pos === 'fixed' || pos === 'sticky') && r.top < innerHeight && r.bottom > 0) return false;
        }
        return true;
      };
      var essais = 0, iv = setInterval(function () { if (libre()) { clearInterval(iv); bar.classList.add('on'); } else if (++essais > 80) { clearInterval(iv); bar.remove(); } }, 1500);
    }
    if (location.hash === '#rv') {
      var y = 0; try { y = +sessionStorage.getItem('rv-y') || 0; sessionStorage.removeItem('rv-y'); } catch (e) {}
      history.replaceState(null, '', path + location.search);
      if (y) setTimeout(function () { window.scrollTo({ top: y * (document.documentElement.scrollHeight - innerHeight), behavior: 'smooth' }); }, 300);
    }
    if (lecture) {
      var t0 = now, tick = false;
      var note = function () {
        tick = false;
        var h = document.documentElement, m = h.scrollHeight - h.clientHeight, p = m > 0 ? (h.scrollTop || document.body.scrollTop) / m : 1;
        if (p > 0.9) { var l = get(KEY); if (l && l.u === path) del(KEY); return; }
        if (p > 0.12 && Date.now() - t0 > 20000) set(KEY, { u: path, t: titre, y: Math.round(p * 100) / 100, at: Date.now() });
      };
      window.addEventListener('scroll', function () { if (!tick) { tick = true; setTimeout(note, 800); } }, { passive: true });
    }

    /* 2. Partager et épingler : en haut (à côté de « Copier le lien ») et en fin de page à lire. */
    if (!lecture && !(cfg.haut && page)) return;
    var img = meta('og:image'), desc = meta('og:title') || titre;
    function boutons(box, ux, copie) {
      var k = ux ? 'ux-b rv-b' : 'rv-b';
      if (navigator.share) {
        var s = el('button', k, T.share); s.type = 'button';
        s.onclick = function () { navigator.share({ title: titre, url: url }).catch(function () {}); };
        box.appendChild(s);
      } else if (copie && navigator.clipboard) {
        var c = el('button', k, T.copy); c.type = 'button';
        c.onclick = function () { navigator.clipboard.writeText(url).then(function () { c.textContent = T.copied; setTimeout(function () { c.textContent = T.copy; }, 1600); }); };
        box.appendChild(c);
      }
      if (cfg.pin && img) {
        var p = el('a', k + ' rv-pin', T.pin);
        p.href = 'https://www.pinterest.com/pin/create/button/?url=' + encodeURIComponent(url) + '&media=' + encodeURIComponent(img) + '&description=' + encodeURIComponent(desc);
        p.target = '_blank'; p.rel = 'noopener nofollow';
        box.appendChild(p);
      }
    }
    var haut = document.querySelector('.ux-page');
    if (haut) boutons(haut, true, false);
    else if (cfg.haut) { var top = el('div', 'rv-top'); boutons(top, false, true); if (top.children.length) h1.parentNode.insertBefore(top, h1.nextSibling); }
    if (!lecture) return;
    var fin = el('div', 'rv-end'); fin.appendChild(el('p', 'rv-end-q', T.endQ));
    var row = el('div', 'rv-row'); boutons(row, !!haut, true);
    if (row.children.length) {
      fin.appendChild(row);
      var ancre = main.querySelector('.faq, #faq, [class*="faq"]');
      if (ancre && ancre.parentNode && main.contains(ancre)) ancre.parentNode.insertBefore(fin, ancre); else main.appendChild(fin);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
