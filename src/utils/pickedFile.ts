import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import type { DocumentPickerAsset } from 'expo-document-picker';

/** Read a document-picker asset. Web cannot use expo-file-system File.text(). */
export async function readPickedDocumentText(
  asset: DocumentPickerAsset
): Promise<string> {
  if (asset.file) {
    return asset.file.text();
  }
  if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    if (!response.ok) {
      throw new Error('read_failed');
    }
    return response.text();
  }
  return new File(asset.uri).text();
}
