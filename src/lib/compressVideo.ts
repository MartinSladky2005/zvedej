// Nativní aplikace video zmenšuje už výběrem (videoExportPreset) a náhled dělá expo-video-thumbnails.
// Webová verze (PWA) má vlastní implementaci v compressVideo.web.ts.
export interface CompressedVideo {
  uri: string;
  mimeType: string;
  size: number;
  thumbnailUri: string | null;
}

export function canCompressVideo() {
  return false;
}

export async function compressVideo(
  _uri: string,
  _opts?: { onProgress?: (p: number) => void; originalSize?: number | null },
): Promise<CompressedVideo | null> {
  return null;
}

export async function webThumbnail(_uri: string): Promise<string | null> {
  return null;
}
