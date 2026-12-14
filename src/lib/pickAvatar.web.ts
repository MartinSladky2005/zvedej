export type PickedImage = { uri: string; mime: string; blob?: Blob };

const SIZE = 512;

/**
 * Web: výběr souboru musí začít přímo v obsluze klepnutí – Safari na iPhonu jinak okno vůbec neotevře.
 * Fotku z iPhonu (klidně 5+ MB, HEIC) zmenšíme a ořízneme na čtverec 512 × 512 JPEG.
 */
export function pickAvatar(): Promise<PickedImage | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.position = 'fixed';
    input.style.left = '-1000px';
    let done = false;
    const finish = (v: PickedImage | null) => {
      if (done) return;
      done = true;
      input.remove();
      resolve(v);
    };
    input.addEventListener('cancel', () => finish(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return finish(null);
      squareJpeg(file)
        .then(finish)
        .catch(() => finish({ uri: URL.createObjectURL(file), mime: file.type || 'image/jpeg', blob: file }));
    });
    document.body.appendChild(input);
    input.click();
  });
}

function squareJpeg(file: File): Promise<PickedImage> {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      if (!s) return reject(new Error('empty image'));
      const out = Math.min(SIZE, s);
      const canvas = document.createElement('canvas');
      canvas.width = out;
      canvas.height = out;
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('no canvas'));
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, out, out);
      URL.revokeObjectURL(src);
      canvas.toBlob(
        (blob) => (blob ? resolve({ uri: URL.createObjectURL(blob), mime: 'image/jpeg', blob }) : reject(new Error('toBlob'))),
        'image/jpeg',
        0.85,
      );
    };
    img.onerror = () => reject(new Error('decode'));
    img.src = src;
  });
}
