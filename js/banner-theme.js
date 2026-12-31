(function () {
  'use strict';

  var BANNERS = [
    { id: '0', maskClass: 'banner-mask-cool' },
    { id: '1', maskClass: 'banner-mask-dark' },
    { id: '2', maskClass: 'banner-mask-none' },
    { id: '4', maskClass: 'banner-mask-cool' },
    { id: '5', maskClass: 'banner-mask-dark-soft' },
    { id: '6', maskClass: 'banner-mask-none' }
  ];

  var MASK_CLASSES = [
    'banner-mask-dark',
    'banner-mask-dark-soft',
    'banner-mask-cool',
    'banner-mask-none'
  ];

  function getSelectedBanner() {
    var tzOffsetMs = new Date().getTimezoneOffset() * 60000;
    var dayNumber = Math.floor((Date.now() - tzOffsetMs) / 86400000);
    var idx = ((dayNumber % BANNERS.length) + BANNERS.length) % BANNERS.length;
    return BANNERS[idx];
  }

  function applyBannerTheme() {
    var selected = getSelectedBanner();
    var bannerUrl = '/medias/banner/' + selected.id + '.jpg';
    var covers = document.querySelectorAll('.bg-cover:not(.post-cover)');

    if (!covers.length) return;

    for (var i = 0; i < covers.length; i++) {
      var el = covers[i];
      el.style.backgroundImage = 'url("' + bannerUrl + '")';
      for (var j = 0; j < MASK_CLASSES.length; j++) {
        el.classList.remove(MASK_CLASSES[j]);
      }
      el.classList.add(selected.maskClass);
    }

    if (document.body) {
      document.body.classList.toggle('banner-theme-none', selected.maskClass === 'banner-mask-none');
    }
  }

  applyBannerTheme();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyBannerTheme);
  }
})();
