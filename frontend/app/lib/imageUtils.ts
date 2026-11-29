import exifr from 'exifr';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB
const TARGET_MAX_BYTES = 800 * 1024; // 800 KB

const DISALLOWED_SOFTWARE_KEYWORDS = [
  'photoshop',
  'gimp',
  'canva',
  'illustrator',
  'corel',
  'paint',
  'snapseed',
  'picsart',
  'lightroom',
  'midjourney',
  'dall-e',
  'stable diffusion',
  'whatsapp',
  'telegram',
  'screenshot',
  'screencap',
];

const DEDICATED_CAMERA_MAKES = [
  'canon',
  'nikon',
  'fujifilm',
  'fuji',
  'olympus',
  'panasonic',
  'leica',
  'pentax',
  'hasselblad',
  'gopro',
  'dji',
  'ricoh',
  'kodak',
  'casio',
  'polaroid',
  'insta360',
];

const ANDROID_MOBILE_KEYWORDS = [
  'samsung',
  'sm-',
  'galaxy',
  'xiaomi',
  'redmi',
  'poco',
  'google',
  'pixel',
  'motorola',
  'moto',
  'huawei',
  'honor',
  'oppo',
  'oneplus',
  'realme',
  'vivo',
  'xperia',
  'lg',
  'nokia',
  'hmd',
  'asus',
  'zenfone',
  'rog',
  'zte',
  'tcl',
  'alcatel',
  'infinix',
  'tecno',
  'itel',
  'nothing',
  'lenovo',
  'hisense',
  'blu',
  'ulefone',
  'doogee',
  'blackview',
  'cubot',
  'meizu',
  'nubia',
  'sharp',
  'kyocera',
  'fairphone',
  'unihertz',
];

const CAMERA_OPTICAL_TAGS = [
  'ExposureTime',
  'FNumber',
  'ISO',
  'ISOSpeedRatings',
  'FocalLength',
  'ShutterSpeedValue',
  'ApertureValue',
  'LensModel',
  'LensMake',
  'WhiteBalance',
  'Flash',
] as const;

export interface CameraMetadataInfo {
  platform: 'iOS' | 'Android';
  make: string;
  model: string;
  deviceLabel: string;
  capturedAt?: Date;
  latitude?: number;
  longitude?: number;
}

function asTrimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function isDedicatedSonyCamera(makeLower: string, modelLower: string): boolean {
  if (!makeLower.includes('sony')) return false;
  return /^(ilce-|dsc-|nex-|slt-|zv-|fx|a\d)/i.test(modelLower);
}

const INVALID_MOBILE_PHOTO_MSG =
  'La imagen no se puede subir. Intenta subir una foto tomada directamente desde tu celular.';

export function detectMobileOS(): 'iOS' | 'Android' | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  ) {
    return 'iOS';
  }
  if (/Android/i.test(ua)) {
    return 'Android';
  }
  return null;
}

/**
 * Lee y valida los metadatos EXIF de una imagen para garantizar que fue tomada
 * con la cámara de un teléfono celular Android o iOS (y no descargada de internet,
 * captura de pantalla o reenviada sin metadatos).
 * Cuando `fromMobileCameraCapture` es true en un dispositivo Android/iOS real,
 * permite la captura directa aunque el navegador móvil haya limpiado los tags EXIF.
 * Debe ejecutarse ANTES de comprimir en Canvas (Canvas elimina los metadatos EXIF).
 */
export async function validateMobileCameraMetadata(
  file: File,
  options?: { fromMobileCameraCapture?: boolean },
): Promise<CameraMetadataInfo> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      'Formato no compatible. Selecciona una imagen JPG, PNG o WebP.',
    );
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('La imagen es demasiado pesada. El máximo permitido es de 10 MB.');
  }

  let exif: Record<string, unknown> | undefined;
  try {
    exif = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      xmp: false,
      icc: false,
      iptc: false,
    });
  } catch {
    exif = undefined;
  }

  const mobileOs = detectMobileOS();
  const allowDirectMobileCapture = Boolean(
    options?.fromMobileCameraCapture && mobileOs,
  );

  if (!exif || typeof exif !== 'object') {
    if (allowDirectMobileCapture && mobileOs) {
      return {
        platform: mobileOs,
        make: mobileOs,
        model: 'Cámara del dispositivo',
        deviceLabel: `Cámara ${mobileOs}`,
        capturedAt: new Date(),
      };
    }
    throw new Error(INVALID_MOBILE_PHOTO_MSG);
  }

  const make = asTrimmedString(exif.Make);
  const model = asTrimmedString(exif.Model);
  const software = asTrimmedString(exif.Software);

  const softwareLower = software.toLowerCase();
  if (
    softwareLower &&
    DISALLOWED_SOFTWARE_KEYWORDS.some((kw) => softwareLower.includes(kw))
  ) {
    throw new Error(INVALID_MOBILE_PHOTO_MSG);
  }

  if (!make && !model) {
    if (allowDirectMobileCapture && mobileOs) {
      return {
        platform: mobileOs,
        make: mobileOs,
        model: 'Cámara del dispositivo',
        deviceLabel: `Cámara ${mobileOs}`,
        capturedAt: new Date(),
      };
    }
    throw new Error(INVALID_MOBILE_PHOTO_MSG);
  }

  const makeLower = make.toLowerCase();
  const modelLower = model.toLowerCase();

  if (
    DEDICATED_CAMERA_MAKES.some((brand) => makeLower.includes(brand)) ||
    isDedicatedSonyCamera(makeLower, modelLower)
  ) {
    throw new Error(INVALID_MOBILE_PHOTO_MSG);
  }

  let platform: 'iOS' | 'Android';
  if (makeLower.includes('apple')) {
    const isIosDevice =
      modelLower.includes('iphone') ||
      modelLower.includes('ipad') ||
      modelLower.includes('ipod');
    if (!isIosDevice) {
      throw new Error(INVALID_MOBILE_PHOTO_MSG);
    }
    platform = 'iOS';
  } else {
    const matchesKnownAndroid = ANDROID_MOBILE_KEYWORDS.some(
      (kw) => makeLower.includes(kw) || modelLower.includes(kw),
    );
    if (!matchesKnownAndroid && (!make || !model)) {
      throw new Error(INVALID_MOBILE_PHOTO_MSG);
    }
    platform = 'Android';
  }

  const rawDate =
    exif.DateTimeOriginal ?? exif.CreateDate ?? exif.DateTimeDigitized;
  if (!rawDate && !allowDirectMobileCapture) {
    throw new Error(INVALID_MOBILE_PHOTO_MSG);
  }

  const opticalSignalsCount = CAMERA_OPTICAL_TAGS.filter(
    (tag) => exif![tag] !== undefined && exif![tag] !== null,
  ).length;

  if (opticalSignalsCount < 2 && !allowDirectMobileCapture) {
    throw new Error(INVALID_MOBILE_PHOTO_MSG);
  }

  const capturedAt =
    rawDate instanceof Date
      ? rawDate
      : typeof rawDate === 'string' || typeof rawDate === 'number'
        ? new Date(rawDate)
        : undefined;

  const deviceLabel =
    model && make && !modelLower.startsWith(makeLower)
      ? `${make} ${model}`
      : model || make;

  const latitude =
    typeof exif.latitude === 'number' && Number.isFinite(exif.latitude)
      ? exif.latitude
      : undefined;
  const longitude =
    typeof exif.longitude === 'number' && Number.isFinite(exif.longitude)
      ? exif.longitude
      : undefined;

  return {
    platform,
    make,
    model,
    deviceLabel,
    capturedAt:
      capturedAt && !Number.isNaN(capturedAt.getTime()) ? capturedAt : undefined,
    latitude,
    longitude,
  };
}

/**
 * Valida tipo MIME y tamaño (<= 10 MB) y comprime la imagen en Canvas
 * a formato WebP < 800 KB (README 14.1).
 */
export async function compressImageToWebP(
  file: File,
): Promise<{ file: File; previewUrl: string; sizeLabel: string }> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      'Formato no compatible. Selecciona únicamente JPG, PNG o WebP.',
    );
  }

  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('La imagen supera el límite permitido de 10 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(new Error('No se pudo procesar la fotografía seleccionada.'));
      element.src = bitmapUrl;
    });

    const maxDim = 1440;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Error al inicializar el compresor de imagen.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.84;
    let blob: Blob | null = null;

    while (quality >= 0.45) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', quality),
      );
      if (blob && blob.size <= TARGET_MAX_BYTES) break;
      quality -= 0.1;
    }

    if (!blob) {
      return {
        file,
        previewUrl: bitmapUrl,
        sizeLabel: `${(file.size / 1024).toFixed(0)} KB`,
      };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'evidencia';
    const webpFile = new File([blob], `${baseName}.webp`, {
      type: 'image/webp',
    });
    const previewUrl = URL.createObjectURL(webpFile);
    const sizeLabel =
      webpFile.size >= 1024 * 1024
        ? `${(webpFile.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(webpFile.size / 1024))} KB`;

    return { file: webpFile, previewUrl, sizeLabel };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function dataUrlToWebpFile(
  dataUrl: string,
  filename = 'captura_camara.webp',
): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const rawFile = new File([blob], filename, { type: blob.type || 'image/jpeg' });
  const compressed = await compressImageToWebP(rawFile);
  URL.revokeObjectURL(compressed.previewUrl);
  return compressed.file;
}
