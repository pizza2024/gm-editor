/**
 * Standardized error class for gm-editor.
 * The `code` field allows the renderer to switch on error kind without
 * parsing message strings.
 */
export type ErrorCode =
  | 'NOT_A_REPO'
  | 'NOT_FOUND'
  | 'AUTH_REQUIRED'
  | 'AUTH_FAILED'
  | 'NETWORK_ERROR'
  | 'CONFLICT'
  | 'IN_PROGRESS'
  | 'NOTHING_TO_COMMIT'
  | 'BRANCH_NOT_FOUND'
  | 'COMMIT_NOT_FOUND'
  | 'UNSUPPORTED_OPERATION'
  | 'IO_ERROR'
  | 'PERMISSION_DENIED'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'UNKNOWN';

export class GmError extends Error {
  override readonly name: string = 'GmError';
  readonly code: ErrorCode;
  override readonly cause?: unknown;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    options?: { cause?: unknown; details?: Record<string, unknown> },
  ) {
    super(message);
    this.code = code;
    this.cause = options?.cause;
    this.details = options?.details;
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details,
    };
  }
}

export function isGmError(value: unknown): value is GmError {
  return value instanceof GmError;
}

export function asGmError(value: unknown): GmError {
  if (isGmError(value)) return value;
  if (value instanceof Error) {
    return new GmError('UNKNOWN', value.message, { cause: value });
  }
  return new GmError('UNKNOWN', String(value));
}
