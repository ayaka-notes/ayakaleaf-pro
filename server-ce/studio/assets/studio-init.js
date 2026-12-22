(function () {
  'use strict';

  var VALID_THEMES = {
    celadon: true,
    fresh: true,
    obsidian: true,
    cobalt: true,
    forest: true
  };

  var VALID_PDF_FILTERS = {
    normal: true,
    warm: true,
    dark: true
  };

  var VALID_EDITOR_FONTS = {
    code: true,
    wenkai: true,
    serif: true
  };

  var VALID_EDITOR_LHS = {
    '1.5': true,
    '1.65': true,
    '1.8': true
  };

  function readStorage(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (err) {
      return null;
    }
  }

  function detectPage(pathname) {
    var path = (pathname || '/').replace(/\/+$/, '') || '/';
    if (path === '/login' || path === '/login/legacy') {
      return 'login';
    }
    if (path === '/register') {
      return 'register';
    }
    if (/^\/project\/[a-f0-9]{24}(?:\/.*)?$/i.test(path)) {
      return 'editor';
    }
    if (/^\/project(?:\/(?:owned|shared|archived|trashed|untagged|tags(?:\/.*)?))?$/i.test(path)) {
      return 'dashboard';
    }
    return 'other';
  }

  function clampEditorSize(rawVal) {
    var num = parseInt(rawVal, 10);
    if (isNaN(num)) {
      return '14';
    }
    if (num < 13) {
      num = 13;
    } else if (num > 18) {
      num = 18;
    }
    return String(num);
  }

  var root = document.documentElement;
  if (!root) {
    return;
  }

  var page = detectPage(window.location ? window.location.pathname : '/');
  root.dataset.studioPage = page;

  var storedTheme = readStorage('studio_theme');
  var theme = storedTheme && VALID_THEMES[storedTheme] ? storedTheme : 'fresh';
  root.dataset.studioTheme = theme;

  var storedPdfFilter = readStorage('studio_pdf_filter');
  var pdfFilterManual = readStorage('studio_pdf_filter_manual') === 'true';
  var pdfFilter = pdfFilterManual && storedPdfFilter && VALID_PDF_FILTERS[storedPdfFilter]
    ? storedPdfFilter
    : (storedPdfFilter && VALID_PDF_FILTERS[storedPdfFilter]
      ? storedPdfFilter
      : (theme === 'obsidian' ? 'dark' : 'normal'));
  root.dataset.studioPdfFilter = pdfFilter;

  var storedEditorFont = readStorage('studio_editor_font');
  root.dataset.studioEditorFont = storedEditorFont && VALID_EDITOR_FONTS[storedEditorFont]
    ? storedEditorFont
    : 'code';

  root.dataset.studioEditorSize = clampEditorSize(readStorage('studio_editor_size'));

  var storedEditorLh = readStorage('studio_editor_lh');
  root.dataset.studioEditorLh = storedEditorLh && VALID_EDITOR_LHS[storedEditorLh]
    ? storedEditorLh
    : '1.65';

  var storedHideSpellcheck = readStorage('studio_hide_spellcheck');
  root.dataset.studioHideSpellcheck = storedHideSpellcheck === 'false' ? 'false' : 'true';

  var storedMathPreview = readStorage('studio_math_preview');
  root.dataset.studioMathPreview = storedMathPreview === 'false' ? 'false' : 'true';

  if (page === 'editor') {
    var storedFocus = readStorage('studio_focus_mode');
    root.dataset.studioFocus = storedFocus === 'true' ? 'true' : 'false';
  }

  function syncBodyTheme() {
    var body = document.body;
    if (!body) {
      return false;
    }
    var activeTheme = root.dataset.studioTheme || theme;
    var targetBodyTheme = activeTheme === 'obsidian' ? 'default' : 'light';
    if (body.getAttribute('data-theme') !== targetBodyTheme) {
      body.setAttribute('data-theme', targetBodyTheme);
    }
    return true;
  }

  if (!syncBodyTheme()) {
    if (typeof MutationObserver === 'function') {
      var bodyObserver = new MutationObserver(function () {
        if (syncBodyTheme()) {
          bodyObserver.disconnect();
        }
      });
      bodyObserver.observe(root, { childList: true });
    }
    document.addEventListener('DOMContentLoaded', syncBodyTheme, { once: true });
  }
})();
