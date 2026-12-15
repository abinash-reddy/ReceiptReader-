import { ALLOWED_MIME_TYPES, AllowedMimeType, MAX_FILE_SIZE_BYTES } from "./schemas";

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  status?: number;
  mimeType?: AllowedMimeType;
}

export function isAllowedMimeType(mime: string): mime is AllowedMimeType {
  return (ALLOWED_MIME_TYPES as readonly string[]).includes(mime.toLowerCase());
}

export function matchesMagicBytes(buffer: Buffer, mimeType: AllowedMimeType): boolean {
  if (buffer.length < 4) return false;

  switch (mimeType) {
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    default:
      return false;
  }
}

export function validateReceiptFile(
  file: { name: string; type: string; size: number },
  buffer?: Buffer
): FileValidationResult {
  if (!file || file.size === 0) {
    return {
      valid: false,
      error: "Uploaded file is empty.",
      status: 400,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 5 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
      status: 413,
    };
  }

  const normalizedType = file.type.toLowerCase().trim();
  if (!isAllowedMimeType(normalizedType)) {
    return {
      valid: false,
      error: `Unsupported file type "${file.type || "unknown"}". Allowed types: PNG, JPG, JPEG, WEBP, PDF.`,
      status: 415,
    };
  }

  if (buffer && !matchesMagicBytes(buffer, normalizedType)) {
    return {
      valid: false,
      error: `File content does not match declared type (${normalizedType}).`,
      status: 415,
    };
  }

  return {
    valid: true,
    mimeType: normalizedType,
  };
}
