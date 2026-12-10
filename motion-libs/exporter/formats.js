(function (root) {
  const formats = {
    '16:9': { width: 1920, height: 1080 },
    '9:16': { width: 1080, height: 1920 },
    '3:4': { width: 1080, height: 1440 },
  };
  if (typeof module === 'object' && module.exports) module.exports = formats;
  else root.VideoFormats = formats;
})(globalThis);
