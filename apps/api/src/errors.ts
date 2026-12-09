import { ErrorCode } from "@ast/shared";

/** Error thrown by services/routes; rendered as `{ error: { code, message, details? } }`. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }

  static notFound(message = "Not found") {
    return new AppError(404, ErrorCode.NOT_FOUND, message);
  }
  static forbidden(message = "You don't have access to this.") {
    return new AppError(403, ErrorCode.FORBIDDEN, message);
  }
  static unauthorized(message = "Please sign in.") {
    return new AppError(401, ErrorCode.UNAUTHORIZED, message);
  }
  static badRequest(code: string, message: string, details?: unknown) {
    return new AppError(400, code, message, details);
  }
}
