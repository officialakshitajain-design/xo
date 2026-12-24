// A private work file on this device. Long videos are written here instead of being held in memory.

const NAME = 'xo-video.tmp';

export async function openScratch() {
  try {
    const folder = await navigator.storage.getDirectory();
    await folder.removeEntry(NAME).catch(() => {}); // the last video's work file
    const handle = await folder.getFileHandle(NAME, { create: true });
    if (!handle.createWritable) return null;
    const { quota = 0, usage = 0 } = await navigator.storage.estimate();
    return { free: Math.max(0, quota - usage) * 0.9, writable: await handle.createWritable(), file: () => handle.getFile() };
  } catch { return null; } // older or private browsing: the video is kept in memory
}
