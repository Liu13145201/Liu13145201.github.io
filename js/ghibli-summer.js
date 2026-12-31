(function () {
  'use strict';

  /* 0. Seasonal Seal & Subtitle Sync (re-callable on PJAX home navigation) */
  if (typeof window.__gsSyncSeason !== 'function') {
    window.__gsSyncSeason = function () {
      var sealEl = document.getElementById('gs-season-seal');
      var subEl = document.getElementById('gs-season-subtitle');
      if (!sealEl || !subEl) return;
      var month = new Date().getMonth() + 1;
      var season;
      if (month >= 3 && month <= 5) {
        season = { seal: '春の日', subtitle: '天暖了，想到什么写什么。' };
      } else if (month >= 6 && month <= 8) {
        season = { seal: '夏の日', subtitle: '夏天很长，随便记点日常。' };
      } else if (month >= 9 && month <= 11) {
        season = { seal: '秋の日', subtitle: '天气凉快，适合折腾和记录。' };
      } else {
        season = { seal: '冬の日', subtitle: '天冷了，窝在屋里留个档。' };
      }
      sealEl.textContent = season.seal;
      subEl.textContent = season.subtitle;
    };
  }

  /* 1. Sticky Header Frosted Glass on Scroll (Homepage Transparent at Top) */
  var header = document.getElementById('gs-header');
  var activeTocUpdater = null;

  function updateHeader() {
    if (!header) return;
    var isHome = document.body.classList.contains('is-home');
    if (isHome) {
      header.classList.toggle('is-scrolled', window.scrollY > 40);
    } else {
      header.classList.add('is-scrolled');
    }
  }

  function onGlobalScroll() {
    updateHeader();
    if (typeof activeTocUpdater === 'function') {
      activeTocUpdater();
    }
  }

  window.addEventListener('scroll', onGlobalScroll, { passive: true });

  /* 2. Day / Night Theme Toggle */
  var THEME_KEY = 'ghibli_summer_theme';
  var themeToggleBtn = document.getElementById('gs-theme-toggle');

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
      var next = cur === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {}
    });
  }

  /* 3. Mobile Navigation Drawer */
  var menuBtn = document.getElementById('gs-menu-toggle');
  var mobileNav = document.getElementById('gs-mobile-nav');

  function closeMobileNav() {
    if (menuBtn && mobileNav) {
      mobileNav.setAttribute('hidden', '');
      menuBtn.setAttribute('aria-expanded', 'false');
    }
  }

  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', function () {
      var isHidden = mobileNav.hasAttribute('hidden');
      if (isHidden) {
        mobileNav.removeAttribute('hidden');
        menuBtn.setAttribute('aria-expanded', 'true');
      } else {
        closeMobileNav();
      }
    });
  }

  /* 4. Code Block Copy Buttons */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function attachCopyButton(container, codeNode) {
    if (!container || !codeNode || container.querySelector('.gs-copy-btn')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gs-copy-btn';
    btn.textContent = '复制';
    btn.addEventListener('click', function () {
      var text = codeNode.innerText || codeNode.textContent || '';
      var onDone = function () {
        btn.textContent = '已复制';
        btn.classList.add('is-copied');
        setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('is-copied');
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(onDone).catch(function () {
          fallbackCopy(text);
          onDone();
        });
      } else {
        fallbackCopy(text);
        onDone();
      }
    });
    container.appendChild(btn);
  }

  function initPerPageFeatures() {
    updateHeader();

    var prose = document.getElementById('gs-article-prose');
    if (prose) {
      var highlights = prose.querySelectorAll('figure.highlight');
      for (var i = 0; i < highlights.length; i++) {
        var codeCell = highlights[i].querySelector('td.code pre') || highlights[i].querySelector('td.code');
        attachCopyButton(highlights[i], codeCell);
      }

      var pres = prose.querySelectorAll('pre');
      for (var j = 0; j < pres.length; j++) {
        if (pres[j].closest('figure.highlight')) continue;
        pres[j].classList.add('gs-plain-pre');
        attachCopyButton(pres[j], pres[j].querySelector('code') || pres[j]);
      }
    }

    /* 5. Sticky TOC Active Link Highlight */
    activeTocUpdater = null;
    var tocCard = document.getElementById('gs-toc-card');
    if (prose && tocCard) {
      var tocLinks = tocCard.querySelectorAll('.toc-link');
      var headings = prose.querySelectorAll('h1[id], h2[id], h3[id]');
      if (tocLinks.length && headings.length) {
        activeTocUpdater = function () {
          var scrollPos = window.scrollY + 110;
          var currentId = headings[0].id;
          for (var k = 0; k < headings.length; k++) {
            if (headings[k].offsetTop <= scrollPos) {
              currentId = headings[k].id;
            }
          }
          for (var m = 0; m < tocLinks.length; m++) {
            var href = tocLinks[m].getAttribute('href') || '';
            var matched = href === '#' + encodeURIComponent(currentId) || href === '#' + currentId;
            tocLinks[m].classList.toggle('is-active', matched);
          }
        };
        activeTocUpdater();
      }
    }
  }

  /* 6. Pure Frontend Local Search Modal (/search.json) */
  var searchModal = document.getElementById('gs-search-modal');
  var searchOpenBtn = document.getElementById('gs-search-open');
  var searchCloseBtn = document.getElementById('gs-search-close');
  var searchBackdrop = document.getElementById('gs-search-backdrop');
  var searchInput = document.getElementById('gs-search-input');
  var searchResults = document.getElementById('gs-search-results');
  var searchCache = null;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlightKeyword(text, kw) {
    var safe = escapeHtml(text);
    if (!kw) return safe;
    var escapedKw = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp('(' + escapedKw + ')', 'gi'), '<mark class="gs-search-mark">$1</mark>');
  }

  function loadSearchIndex() {
    if (searchCache) return Promise.resolve(searchCache);
    var url = window.__GS_SEARCH_URL__ || '/search.json';
    return fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (data) {
        searchCache = Array.isArray(data) ? data : [];
        return searchCache;
      });
  }

  function renderSearch(query) {
    if (!searchResults) return;
    var q = (query || '').trim();
    if (!q) {
      searchResults.innerHTML = '<p class="gs-search-hint">输入关键字开始检索站内文章。</p>';
      return;
    }
    var kw = q.toLowerCase();
    loadSearchIndex().then(function (items) {
      var hits = [];
      for (var n = 0; n < items.length; n++) {
        var it = items[n];
        var title = it.title || '';
        var content = it.content || '';
        var tagsStr = (it.tags || []).join(' ');
        var idxT = title.toLowerCase().indexOf(kw);
        var idxC = content.toLowerCase().indexOf(kw);
        var idxTag = tagsStr.toLowerCase().indexOf(kw);
        if (idxT >= 0 || idxC >= 0 || idxTag >= 0) {
          var start = Math.max(0, (idxC >= 0 ? idxC : 0) - 24);
          var snippet = content.slice(start, start + 110);
          if (start > 0) snippet = '…' + snippet;
          if (start + 110 < content.length) snippet += '…';
          hits.push({ title: title, url: it.url, snippet: snippet });
        }
      }
      if (!hits.length) {
        searchResults.innerHTML = '<p class="gs-search-hint">没有找到与 “' + escapeHtml(q) + '” 相关的文章。</p>';
        return;
      }
      searchResults.innerHTML = hits.map(function (h) {
        return (
          '<a class="gs-search-item" href="' + escapeHtml(h.url) + '">' +
            '<div class="gs-search-item-title">' + highlightKeyword(h.title, q) + '</div>' +
            '<div class="gs-search-item-snippet">' + highlightKeyword(h.snippet, q) + '</div>' +
          '</a>'
        );
      }).join('');
    }).catch(function () {
      searchResults.innerHTML = '<p class="gs-search-hint">搜索索引加载失败，请稍后重试。</p>';
    });
  }

  function openSearch() {
    if (!searchModal) return;
    searchModal.removeAttribute('hidden');
    loadSearchIndex();
    if (searchInput) {
      searchInput.focus();
      if (searchInput.value) renderSearch(searchInput.value);
    }
  }

  function closeSearch() {
    if (!searchModal) return;
    searchModal.setAttribute('hidden', '');
  }

  if (searchOpenBtn) searchOpenBtn.addEventListener('click', openSearch);
  if (searchCloseBtn) searchCloseBtn.addEventListener('click', closeSearch);
  if (searchBackdrop) searchBackdrop.addEventListener('click', closeSearch);
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      renderSearch(searchInput.value);
    });
  }

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape' && searchModal && !searchModal.hasAttribute('hidden')) {
      closeSearch();
    }
  });

  window.__gsInitPage = initPerPageFeatures;
  window.__gsCloseSearch = closeSearch;
  window.__gsCloseMobileNav = closeMobileNav;

  initPerPageFeatures();
})();
