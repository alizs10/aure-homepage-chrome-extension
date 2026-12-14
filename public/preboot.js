(function () {
  try {
    var theme = localStorage.getItem('aure_theme');
    var isDark =
      theme === 'dark' ||
      ((!theme || theme === 'system') &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.backgroundColor = '#09090b';
    }
  } catch {
    // Ignore storage errors
  }

  var isNewTabPage =
    window.location.href.indexOf('chrome://newtab') === 0 ||
    window.location.href.indexOf('about:newtab') === 0 ||
    window.location.href.indexOf('about:home') === 0 ||
    /\/(newtab|index)\.html$/.test(window.location.pathname) ||
    window.location.protocol === 'moz-extension:';

  if (!isNewTabPage) return;

  var isFirefox = window.location.protocol === 'moz-extension:';

  if (isFirefox) {
    if (window.location.hash.indexOf('focused') !== -1) {
      try {
        sessionStorage.setItem('aure_focus_bypass', 'true');
      } catch {
        // Ignore storage errors
      }
      window.history.replaceState(null, '', window.location.pathname + '#/');
      return;
    }

    var handled = null;
    try {
      handled = sessionStorage.getItem('aure_focus_bypass');
    } catch {
      // Ignore storage errors
    }

    if (!handled && typeof browser !== 'undefined' && browser.runtime && browser.runtime.sendMessage) {
      try {
        sessionStorage.setItem('aure_focus_bypass', 'swapping');
      } catch {
        // Ignore storage errors
      }

      window.__aureSwappingTab = true;

      var markSkippedAndMount = function () {
        try {
          sessionStorage.setItem('aure_focus_bypass', 'true');
        } catch {
          // Ignore storage errors
        }
        window.__aureSwapSkipped = true;
        if (typeof window.__aureMountApp === 'function') {
          window.__aureMountApp();
        }
      };

      var sendSwap = function () {
        if (document.visibilityState !== 'visible') return;
        document.removeEventListener('visibilitychange', sendSwap);
        browser.runtime
          .sendMessage({ action: 'SWAP_FIREFOX_NEWTAB_FOR_FOCUS' })
          .then(function (res) {
            if (res && (res.status === 'skipped' || res.status === 'error')) {
              markSkippedAndMount();
            }
          })
          .catch(markSkippedAndMount);
      };

      if (document.visibilityState === 'visible') {
        sendSwap();
      } else {
        document.addEventListener('visibilitychange', sendSwap);
      }
    }
  } else {
    var chromeHandled = null;
    try {
      chromeHandled = sessionStorage.getItem('aure_focus_bypass');
    } catch {
      // Ignore storage errors
    }

    if (!chromeHandled && window.location.search !== '?focused') {
      try {
        sessionStorage.setItem('aure_focus_bypass', 'true');
      } catch {
        // Ignore storage errors
      }
      window.__aureSwappingTab = true;
      window.location.search = '?focused';
    } else if (window.location.search === '?focused') {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    }
  }
})();
