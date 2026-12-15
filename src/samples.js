import lakeUrl from './assets/samples/lake.jpg';
import forestUrl from './assets/samples/forest.jpg';

/**
 * Two locally bundled photographs (Unsplash) with embedded EXIF so the demo
 * exercises the exact same upload → parse → render path as user files.
 */
export const SAMPLES = [
  {
    key: 'lake',
    url: lakeUrl,
    name: '湖畔晨光.jpg',
    title: '湖畔晨光',
    credit: 'Unsplash',
    styleHint: '附加式 · 直接叠加 · Fujifilm',
  },
  {
    key: 'forest',
    url: forestUrl,
    name: '林间光束.jpg',
    title: '林间光束',
    credit: 'Unsplash',
    styleHint: '边框式 · 墨黑纸 · Sony',
  },
];

export async function loadSampleFiles() {
  const results = await Promise.all(
    SAMPLES.map(async (sample) => {
      const response = await fetch(sample.url);
      if (!response.ok) throw new Error('示例照片加载失败');
      const blob = await response.blob();
      const file = new File([blob], sample.name, { type: blob.type || 'image/jpeg' });
      return { file, sample };
    }),
  );
  return results;
}
