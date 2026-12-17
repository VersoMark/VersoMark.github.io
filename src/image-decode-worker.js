self.onmessage = async (event) => {
  const file = event.data?.file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    self.postMessage({ bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ error: String(error?.message || error || 'decode-error') });
  }
};
