import type { DocKind, DocRequirement, IncomeType } from '@plata-clara/core';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'react-native';
import type { z } from 'zod';
import demoContract from '../assets/demo/contrato-demo.jpg';
import { api, ApiError } from './api';
import { checkFile, type Mime } from './file-type';

type Kind = z.infer<typeof DocKind>;
export type PickSource = 'camera' | 'gallery' | 'file';
export interface PickedFile {
  bytes: ArrayBuffer;
  mime: Mime;
}
export type PickResult = { status: 'picked'; file: PickedFile } | { status: 'cancelled' | 'denied' | 'format' | 'too_big' };

export const KIND_BY_INCOME: Record<Exclude<z.infer<typeof IncomeType>, 'family'>, Kind> = { client: 'contract', salary: 'payslip', sale: 'sale_receipt' };
export const KIND_BY_DOC: Record<DocRequirement['doc_id'], Kind> = {
  DOC_INVOICE_PERIOD: 'invoice', DOC_CONTRACT: 'contract', DOC_PAYSLIP_PERIOD: 'payslip', DOC_FAMILY_DECLARATION: 'other', DOC_SALE_PROOF: 'sale_receipt',
};

const READ_TIMEOUT_MS = 15_000;

/** En el celular, `file://` se lee con expo-file-system: XHR y fetch de React Native no lo soportan y se cuelgan. */
const readBytes = async (uri: string): Promise<ArrayBuffer> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('MSG_GENERIC_ERROR')), READ_TIMEOUT_MS);
  });
  const read = async (): Promise<ArrayBuffer> => {
    if (uri.startsWith('file:')) {
      const bytes = await new File(uri).bytes();
      return bytes.slice().buffer;
    }
    return (await fetch(uri)).arrayBuffer();
  };
  try {
    const bytes = await Promise.race([read(), late]);
    if (bytes.byteLength === 0) throw new ApiError('MSG_GENERIC_ERROR');
    return bytes;
  } catch {
    throw new ApiError('MSG_GENERIC_ERROR');
  } finally {
    clearTimeout(timer);
  }
};

const toResult = async (uri: string): Promise<PickResult> => {
  const bytes = await readBytes(uri);
  const check = checkFile(bytes);
  return check.ok ? { status: 'picked', file: { bytes, mime: check.mime } } : { status: check.reason };
};

// Calidad 1 y sin edición: cualquier recompresión cambia el hash del documento.
const IMAGE_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 1,
  allowsEditing: false,
  allowsMultipleSelection: false,
  exif: false,
  base64: false,
  preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
};

export const pick = async (source: PickSource): Promise<PickResult> => {
  if (source === 'file') {
    const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png'], copyToCacheDirectory: true, multiple: false });
    const uri = res.canceled ? undefined : res.assets[0]?.uri;
    return uri === undefined ? { status: 'cancelled' } : toResult(uri);
  }
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return { status: 'denied' };
  }
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(IMAGE_OPTIONS) : await ImagePicker.launchImageLibraryAsync(IMAGE_OPTIONS);
  const uri = res.canceled ? undefined : res.assets[0]?.uri;
  return uri === undefined ? { status: 'cancelled' } : toResult(uri);
};

/** Contrato sintético empaquetado con la app: mismos bytes que `synthetic/`, así acierta la caché de la demo. */
export const pickDemoContract = async (): Promise<PickResult> => {
  // Metro devuelve un número en el celular y una URL (o `{ uri }`) en web.
  const asset: unknown = demoContract;
  if (typeof asset === 'number') return toResult(Image.resolveAssetSource(asset)?.uri ?? '');
  return toResult(typeof asset === 'object' && asset !== null && 'uri' in asset ? String(asset.uri) : String(asset));
};

const sha256 = async (bytes: ArrayBuffer): Promise<string> => {
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
};

export const upload = async (file: PickedFile, kind: Kind): Promise<string> => {
  const res = await api.uploadUrl({ mime: file.mime, sha256: await sha256(file.bytes), kind });
  if (res.signed_url !== null) {
    try {
      await api.putBytes(res.signed_url, file.bytes, file.mime);
    } catch (e) {
      // Si ya estaba guardado, volver a subirlo puede responder "duplicado".
      if (!res.already_exists) throw e;
    }
  } else if (!res.already_exists) throw new ApiError('MSG_GENERIC_ERROR');
  return res.document_id;
};
