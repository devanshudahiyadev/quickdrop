// Errors from Edge Function calls, as { code, message } (the shape every function returns)
import {
  FunctionsFetchError,
  FunctionsHttpError,
  FunctionsRelayError,
} from '@supabase/supabase-js';

export class ApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

export async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body = (await (error.context as Response).json()) as {
        error?: { code?: string; message?: string };
      };
      if (body.error?.code && body.error.message) {
        return new ApiError(body.error.code, body.error.message);
      }
    } catch {
      // Unreadable body: fall through to the generic error
    }
    return new ApiError('unknown', GENERIC_MESSAGE);
  }
  if (error instanceof FunctionsFetchError) {
    return new ApiError('network', "Can't reach QuickDrop. Check your connection and try again.");
  }
  if (error instanceof FunctionsRelayError) {
    return new ApiError('unavailable', 'QuickDrop is unavailable right now. Please try again.');
  }
  return new ApiError('unknown', GENERIC_MESSAGE);
}
