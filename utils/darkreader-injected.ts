const darkReaderInjected = `
(function() {
  if (window.__vcDarkReaderInjected) return;
  window.__vcDarkReaderInjected = true;

  function applyDarkReader() {
    if (!window.DarkReader || typeof window.DarkReader.enable !== 'function') {
      return false;
    }
    try {
      if (typeof window.DarkReader.setFetchMethod === 'function') {
        window.DarkReader.setFetchMethod(window.fetch);
      }
      window.DarkReader.enable({
        brightness: 100,
        contrast: 90,
        sepia: 10
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  if (applyDarkReader()) return;

  var script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/darkreader/4.9.109/darkreader.min.js';
  script.async = true;
  script.onload = function() {
    applyDarkReader();
  };
  var target = document.head || document.documentElement;
  if (target) {
    target.appendChild(script);
  }
})();
`;

export default darkReaderInjected;
