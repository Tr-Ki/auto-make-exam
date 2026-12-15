import { inflateRawSync } from "node:zlib";

export const MAX_ZIP_ENTRIES = 500;
export const MAX_ZIP_ENTRY_BYTES = 10 * 1024 * 1024; // 10MB uncompressed guard

interface ZipEntryMeta {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function findEocdOffset(buf: Buffer): number {
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      return i;
    }
  }
  return -1;
}

function readCentralDirectory(buf: Buffer): ZipEntryMeta[] {
  const eocdOffset = findEocdOffset(buf);
  if (eocdOffset === -1) {
    throw new Error("INVALID_ZIP");
  }

  const centralDirOffset = buf.readUInt32LE(eocdOffset + 16);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error("ZIP_TOO_MANY_ENTRIES");
  }

  const entries: ZipEntryMeta[] = [];
  let ptr = centralDirOffset;

  for (let idx = 0; idx < totalEntries; idx++) {
    if (ptr + 46 > buf.length || buf.readUInt32LE(ptr) !== 0x02014b50) {
      throw new Error("INVALID_ZIP_DIRECTORY");
    }

    const compressionMethod = buf.readUInt16LE(ptr + 10);
    const compressedSize = buf.readUInt32LE(ptr + 20);
    const uncompressedSize = buf.readUInt32LE(ptr + 24);
    const fileNameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOffset = buf.readUInt32LE(ptr + 42);

    const fileName = buf
      .subarray(ptr + 46, ptr + 46 + fileNameLen)
      .toString("utf8");

    entries.push({
      fileName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    ptr += 46 + fileNameLen + extraLen + commentLen;
  }

  return entries;
}

export function listZipEntries(buf: Buffer): string[] {
  return readCentralDirectory(buf).map((e) => e.fileName);
}

export function readZipEntryBuffer(buf: Buffer, entryName: string): Buffer | null {
  const entries = readCentralDirectory(buf);
  const target = entries.find((e) => e.fileName === entryName);
  if (!target) return null;

  if (target.uncompressedSize > MAX_ZIP_ENTRY_BYTES) {
    throw new Error("ZIP_ENTRY_TOO_LARGE");
  }

  const offset = target.localHeaderOffset;
  if (offset + 30 > buf.length || buf.readUInt32LE(offset) !== 0x04034b50) {
    throw new Error("INVALID_ZIP_LOCAL_HEADER");
  }

  const localNameLen = buf.readUInt16LE(offset + 26);
  const localExtraLen = buf.readUInt16LE(offset + 28);
  const dataStart = offset + 30 + localNameLen + localExtraLen;
  const dataEnd = dataStart + target.compressedSize;
  if (dataEnd > buf.length) {
    throw new Error("INVALID_ZIP_DATA_BOUNDS");
  }

  const slice = buf.subarray(dataStart, dataEnd);
  if (target.compressionMethod === 0) {
    return Buffer.from(slice);
  }
  if (target.compressionMethod === 8) {
    const out = inflateRawSync(slice, { maxOutputLength: MAX_ZIP_ENTRY_BYTES });
    return out;
  }

  throw new Error(`UNSUPPORTED_ZIP_COMPRESSION_${target.compressionMethod}`);
}

export function readZipEntryText(buf: Buffer, entryName: string): string | null {
  const out = readZipEntryBuffer(buf, entryName);
  return out ? out.toString("utf8") : null;
}
