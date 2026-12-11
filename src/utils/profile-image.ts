import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;
const PROFILE_PHOTO_SIZE = 512;
const QUALITY_STEPS = [0.86, 0.72, 0.58, 0.44, 0.3];

export type ProcessedProfileImage = {
  bytes: ArrayBuffer;
  extension: 'webp' | 'jpg';
  contentType: 'image/webp' | 'image/jpeg';
  previewUri: string;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown image processing error.';
}

async function encodeWithinLimit(
  image: Awaited<ReturnType<ReturnType<typeof ImageManipulator.manipulate>['renderAsync']>>,
  format: SaveFormat,
  extension: ProcessedProfileImage['extension'],
  contentType: ProcessedProfileImage['contentType'],
): Promise<ProcessedProfileImage> {
  for (const compress of QUALITY_STEPS) {
    const savedImage = await image.saveAsync({ format, compress });
    const response = await fetch(savedImage.uri);
    if (!response.ok) throw new Error('The processed photo could not be read.');

    const bytes = await response.arrayBuffer();
    if (bytes.byteLength <= MAX_PROFILE_PHOTO_BYTES) {
      return { bytes, extension, contentType, previewUri: savedImage.uri };
    }
  }

  throw new Error('The selected photo could not be compressed below the 2 MiB upload limit.');
}

export async function processProfileImage(uri: string): Promise<ProcessedProfileImage> {
  const scaledSource = await ImageManipulator.manipulate(uri, {
    maxWidth: 2048,
    maxHeight: 2048,
  }).renderAsync();
  const cropSize = Math.min(scaledSource.width, scaledSource.height);
  const croppedImage = await ImageManipulator.manipulate(scaledSource)
    .crop({
      originX: Math.floor((scaledSource.width - cropSize) / 2),
      originY: Math.floor((scaledSource.height - cropSize) / 2),
      width: cropSize,
      height: cropSize,
    })
    .resize({ width: PROFILE_PHOTO_SIZE, height: PROFILE_PHOTO_SIZE })
    .renderAsync();

  try {
    return await encodeWithinLimit(croppedImage, SaveFormat.WEBP, 'webp', 'image/webp');
  } catch (webpError) {
    try {
      return await encodeWithinLimit(
        croppedImage,
        SaveFormat.JPEG,
        'jpg',
        'image/jpeg',
      );
    } catch (jpegError) {
      throw new Error(
        `Could not prepare this photo as WebP (${getErrorMessage(webpError)}) or JPEG (${getErrorMessage(jpegError)}).`,
      );
    }
  }
}
