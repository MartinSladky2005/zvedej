import * as ImagePicker from 'expo-image-picker';

export type PickedImage = { uri: string; mime: string; blob?: Blob };

/** Vybere profilovou fotku z galerie (čtvercový výřez dělá systémový editor). */
export async function pickAvatar(): Promise<PickedImage | null> {
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  return { uri: a.uri, mime: a.mimeType ?? 'image/jpeg' };
}
