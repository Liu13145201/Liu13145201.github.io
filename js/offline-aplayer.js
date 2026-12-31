(function () {
  'use strict';

  var STORAGE_KEY = 'legacy_blog_offline_aplayer_v1';
  var CONTAINER_ID = 'aplayer';

  var TRACKS = [
    {
      name: '挪威的森林 (口琴)',
      artist: '园园、Tenholes蓝调口琴',
      url: '/medias/music/' + encodeURIComponent('园园 - 挪威的森林 (口琴).mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: '500Miles 五百里路 (口琴版)',
      artist: '园园',
      url: '/medias/music/' + encodeURIComponent('园园 - 500Miles 五百里路 (口琴版).mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: 'Summer (菊次郎的夏天)(PIANO VER.)',
      artist: '久石让',
      url: '/medias/music/' + encodeURIComponent('久石让 - Summer (菊次郎的夏天)(PIANO VER.).mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: '小夜曲',
      artist: 'Franz Schubert',
      url: '/medias/music/' + encodeURIComponent('Franz  Schubert - 小夜曲.mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: 'Bella Ciao',
      artist: 'Sam Wood',
      url: '/medias/music/' + encodeURIComponent('Sam Wood - Bella Ciao.mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: 'Bella Ciao',
      artist: 'Yves Montand',
      url: '/medias/music/' + encodeURIComponent('Yves Montand - Bella Ciao.mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: '男孩 (Live)',
      artist: '梁博',
      url: '/medias/music/' + encodeURIComponent('梁博 - 男孩 (Live).mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: 'FLASH',
      artist: 'Perfume',
      url: '/medias/music/' + encodeURIComponent('Perfume - FLASH.mp3'),
      cover: '/medias/avatar.jpg'
    },
    {
      name: '世末歌者',
      artist: '乐正绫、洛天依',
      url: '/medias/music/' + encodeURIComponent('乐正绫、洛天依 - 世末歌者.mp3'),
      cover: '/medias/avatar.jpg'
    }
  ];

  function readState() {
    try {
      var raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function writeState(state) {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  function clampVolume(v, fallback) {
    if (typeof v !== 'number' || !isFinite(v)) return fallback;
    return Math.min(1, Math.max(0, v));
  }

  function initOfflineAPlayer() {
    var el = document.getElementById(CONTAINER_ID);
    if (!el || typeof window.APlayer === 'undefined') return;
    if (window.__offlineAPlayer || el.getAttribute('data-aplayer-init') === '1') return;
    el.setAttribute('data-aplayer-init', '1');

    var saved = readState();
    var shouldResume = !!(saved && saved.playing === true);
    var savedIndex = saved && typeof saved.index === 'number' && saved.index >= 0 && saved.index < TRACKS.length
      ? Math.floor(saved.index)
      : 0;
    var savedTime = saved && typeof saved.currentTime === 'number' && isFinite(saved.currentTime) && saved.currentTime > 0
      ? saved.currentTime
      : 0;
    var initialVolume = clampVolume(saved ? saved.volume : undefined, 0.7);

    var ap = new window.APlayer({
      container: el,
      fixed: true,
      mini: true,
      autoplay: false,
      theme: '#42b983',
      loop: 'all',
      order: 'list',
      preload: shouldResume ? 'auto' : 'none',
      volume: initialVolume,
      listFolded: true,
      audio: TRACKS
    });

    window.__offlineAPlayer = ap;

    var restoring = false;
    var lastTimeSave = 0;

    function snapshotState(forcePlaying) {
      var idx = ap.list && typeof ap.list.index === 'number' ? ap.list.index : 0;
      var curTime = ap.audio && isFinite(ap.audio.currentTime) ? ap.audio.currentTime : 0;
      var vol = ap.audio && isFinite(ap.audio.volume) ? ap.audio.volume : initialVolume;
      var isPlaying = typeof forcePlaying === 'boolean'
        ? forcePlaying
        : (ap.audio ? !ap.audio.paused : false);
      writeState({
        index: idx,
        currentTime: curTime,
        playing: isPlaying,
        volume: vol
      });
    }

    if (saved) {
      restoring = true;
      if (savedIndex !== 0 && ap.list && typeof ap.list.switch === 'function') {
        ap.list.switch(savedIndex);
      }
      if (typeof ap.volume === 'function') {
        ap.volume(initialVolume, true);
      }

      if (shouldResume) {
        var didResume = false;
        var finishResume = function () {
          if (didResume) return;
          didResume = true;
          if (savedTime > 0) {
            try {
              var dur = ap.audio && isFinite(ap.audio.duration) ? ap.audio.duration : Infinity;
              var seekTarget = Math.min(savedTime, Math.max(0, dur - 0.5));
              if (seekTarget > 0) {
                ap.seek(seekTarget);
              }
            } catch (e) {}
          }
          try {
            var playRes = ap.play();
            if (playRes && typeof playRes.catch === 'function') {
              playRes.catch(function () {});
            }
          } catch (e) {}
          setTimeout(function () {
            restoring = false;
          }, 250);
        };

        if (ap.audio && ap.audio.readyState >= 1) {
          finishResume();
        } else if (ap.audio) {
          ap.audio.addEventListener('loadedmetadata', finishResume, { once: true });
          ap.audio.addEventListener('canplay', finishResume, { once: true });
          setTimeout(function () {
            if (!didResume) {
              finishResume();
            }
          }, 2000);
        } else {
          restoring = false;
        }
      } else {
        setTimeout(function () {
          restoring = false;
        }, 100);
      }
    }

    ap.on('play', function () {
      if (restoring) return;
      snapshotState(true);
    });

    ap.on('pause', function () {
      if (restoring) return;
      snapshotState(false);
    });

    ap.on('listswitch', function () {
      if (restoring) return;
      snapshotState();
    });

    ap.on('volumechange', function () {
      if (restoring) return;
      snapshotState();
    });

    ap.on('timeupdate', function () {
      if (restoring) return;
      var now = Date.now();
      if (now - lastTimeSave >= 500) {
        lastTimeSave = now;
        snapshotState();
      }
    });

    window.addEventListener('pagehide', function () {
      if (!restoring) snapshotState();
    });
    window.addEventListener('beforeunload', function () {
      if (!restoring) snapshotState();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initOfflineAPlayer);
  } else {
    initOfflineAPlayer();
  }
})();
