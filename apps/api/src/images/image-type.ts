const startsWith = (data: Uint8Array, bytes: number[], from = 0) =>
  bytes.every((byte, index) => data[from + index] === byte);

/** The type of a picture by its first bytes, or null for anything else. */
export function imageType(data: Uint8Array): string | null {
  if (startsWith(data, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  // "RIFF", four bytes of size, "WEBP"
  if (
    startsWith(data, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(data, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp';
  }
  return null;
}
