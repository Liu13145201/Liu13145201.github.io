(function () {
  'use strict';

  var CONTAINER_ID = 'gs-pjax-container';
  var NON_PAGE_EXT_RE = /\.(?:mp3|wav|ogg|m4a|flac|png|jpe?g|gif|webp|svg|ico|pdf|zip|rar|7z|xml|json|txt|lrc|css|js)$/i;
  var activeController = null;
  var navSeq = 0;

  function normalizePathname(p) {
    if (!p) return '/';
    return p.length > 1 && p.charAt(p.length - 1) === '/' ? p : p + (p.indexOf('.') >= 0 ? '' : '/');
  }

  function updateNavHighlight(targetPathname) {
    var normTarget = normalizePathname(targetPathname);
    var isHomeTarget = normTarget === '/' || normTarget === '/index.html';
    var links = document.querySelectorAll('#gs-header .gs-nav-link, #gs-header .gs-mobile-link');
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var href = link.getAttribute('href') || '';
      var parsed;
      try {
        parsed = new URL(href, window.location.origin);
      } catch (e) {
        continue;
      }
      var linkPath = normalizePathname(parsed.pathname);
      var active = false;
      if (linkPath === '/') {
        active = isHomeTarget;
      } else {
        active = normTarget.indexOf(linkPath) === 0;
      }
      link.classList.toggle('is-active', active);
    }
  }

  function shouldInterceptLink(anchor, event) {
    if (!anchor || event.defaultPrevented) return false;
    if (event.button !== 0) return false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
    if (anchor.hasAttribute('download') || anchor.hasAttribute('data-no-pjax')) return false;

    var target = (anchor.getAttribute('target') || '').trim().toLowerCase();
    if (target && target !== '_self') return false;

    var rawHref = (anchor.getAttribute('href') || '').trim();
    if (!rawHref || rawHref.charAt(0) === '#') return false;
    if (/^(?:mailto:|tel:|javascript:)/i.test(rawHref)) return false;

    var url;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch (e) {
      return false;
    }

    if (url.origin !== window.location.origin) return false;
    if (url.pathname.indexOf('/my-old-blog') === 0) return false;
    if (NON_PAGE_EXT_RE.test(url.pathname)) return false;

    if (
      url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      url.hash
    ) {
      return false;
    }

    return url;
  }

  function scrollToTarget(hash) {
    if (hash && hash.length > 1) {
      var id = hash.slice(1);
      var targetEl = document.getElementById(id) || document.getElementById(decodeURIComponent(id));
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'auto' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function navigate(targetUrlStr, pushHistory) {
    var container = document.getElementById(CONTAINER_ID);
    if (!container || typeof window.fetch !== 'function' || typeof window.DOMParser !== 'function') {
      window.location.href = targetUrlStr;
      return;
    }

    if (activeController && typeof activeController.abort === 'function') {
      activeController.abort();
    }
    activeController = typeof window.AbortController === 'function' ? new window.AbortController() : null;
    var mySeq = ++navSeq;

    var fetchOpts = {
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'GS-PJAX' }
    };
    if (activeController) {
      fetchOpts.signal = activeController.signal;
    }

    fetch(targetUrlStr, fetchOpts)
      .then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        var ctype = res.headers.get('content-type') || '';
        if (ctype && ctype.indexOf('text/html') === -1) {
          throw new Error('Not HTML: ' + ctype);
        }
        return res.text().then(function (html) {
          return { html: html, finalUrl: res.url || targetUrlStr };
        });
      })
      .then(function (payload) {
        if (mySeq !== navSeq) return;

        var finalParsed = new URL(payload.finalUrl, window.location.href);
        if (finalParsed.origin !== window.location.origin) {
          window.location.href = payload.finalUrl;
          return;
        }

        var parsedDoc = new window.DOMParser().parseFromString(payload.html, 'text/html');
        var nextContainer = parsedDoc.getElementById(CONTAINER_ID);
        if (!nextContainer) {
          window.location.href = targetUrlStr;
          return;
        }

        if (parsedDoc.title) {
          document.title = parsedDoc.title;
        }

        var nextIsHome = !!(parsedDoc.body && parsedDoc.body.classList.contains('is-home'));
        document.body.classList.toggle('is-home', nextIsHome);

        container.innerHTML = nextContainer.innerHTML;

        var targetParsed = new URL(targetUrlStr, window.location.href);
        var stateUrl = targetParsed.pathname + targetParsed.search + targetParsed.hash;
        if (pushHistory) {
          window.history.pushState({ gsPjax: true, url: stateUrl }, document.title, stateUrl);
        }

        updateNavHighlight(targetParsed.pathname);
        if (typeof window.__gsCloseSearch === 'function') window.__gsCloseSearch();
        if (typeof window.__gsCloseMobileNav === 'function') window.__gsCloseMobileNav();
        if (typeof window.__gsSyncSeason === 'function') window.__gsSyncSeason();
        if (typeof window.__gsInitPage === 'function') window.__gsInitPage();

        scrollToTarget(targetParsed.hash);
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') return;
        if (pushHistory) {
          window.location.href = targetUrlStr;
        } else {
          window.location.reload();
        }
      });
  }

  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    var anchor = target.closest('a[href]');
    var url = shouldInterceptLink(anchor, e);
    if (!url) return;

    e.preventDefault();
    navigate(url.href, true);
  });

  window.addEventListener('popstate', function () {
    navigate(window.location.href, false);
  });

  if (window.history && typeof window.history.replaceState === 'function') {
    window.history.replaceState(
      { gsPjax: true, url: window.location.pathname + window.location.search + window.location.hash },
      document.title,
      window.location.href
    );
  }
})();
