(() => {
  'use strict';
  const key = 'cursor-motion-library.presets.v1';

  function read() {
    const value = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value : [];
  }

  function fill(select, action) {
    const previous = select.value;
    select.replaceChildren(new Option('选择已保存预设', ''));
    try {
      for (const item of read().filter(item => item.action === action)) {
        select.add(new Option(item.name, item.name));
      }
    } catch {
      select.options[0].textContent = '无法读取本地预设';
    }
    select.value = [...select.options].some(option => option.value === previous) ? previous : '';
  }

  window.CursorPresetStore = {
    key,
    fill,
    get(action, name) { return read().find(item => item.action === action && item.name === name); },
    save(action, name, options) {
      const items = read().filter(item => item.action !== action || item.name !== name);
      items.push({ action, name, options });
      localStorage.setItem(key, JSON.stringify(items));
    },
  };
})();
