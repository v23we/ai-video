/* Load inside an importable animation. The workbench sends source time in seconds. */
window.MotionWorkbench = {
  connect({ configure, seek }) {
    if (typeof configure !== 'function' || typeof seek !== 'function') {
      throw new TypeError('MotionWorkbench.connect requires configure and seek.');
    }
    window.addEventListener('message', async event => {
      const { data, source, origin } = event;
      if (source !== window.parent || source === window || data?.type !== 'motion-workbench/v1') return;
      if (!['hello', 'configure', 'seek'].includes(data.action)) return;
      const reply = { type: 'motion-workbench-reply/v1', id: data.id };
      try {
        if (data.action === 'configure') await configure(data.value);
        if (data.action === 'seek') await seek(data.value);
      } catch (error) {
        reply.error = String(error?.message ?? error);
      }
      source.postMessage(reply, origin === 'null' ? '*' : origin);
    });
  }
};
