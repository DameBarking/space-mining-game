/** Standard error codes used across the app. */
export const ERROR_CODES = {
    VALIDATION_ERROR: { status: 400, message: "Validation failed" },
    UNAUTHORIZED:     { status: 401, message: "Unauthorized" },
    NOT_FOUND:        { status: 404, message: "Resource not found" },
    CONFLICT:         { status: 409, message: "Resource already exists" },
    DATABASE_ERROR:   { status: 500, message: "Database error" },
    INTERNAL_ERROR:   { status: 500, message: "Internal server error" },
};

/**
 * Custom error class. Throw with a code from ERROR_CODES and an optional message.
 * @example throw new AppError('NOT_FOUND', 'Task not found');
 */
export class AppError extends Error {
  /** @param {string} code - Key from ERROR_CODES.  @param {string} [details] - Custom message. */
  constructor(code, details) {
    const template = ERROR_CODES[code] || ERROR_CODES.INTERNAL_ERROR;

    super(details || template.message);

    this.code = code;
    this.status = template.status;
  }
}

export const errorHandler = (err, req, res, next) => {
  console.error(err);

  const code = err.code && ERROR_CODES[err.code] ? err.code : 'INTERNAL_ERROR';
  const status = ERROR_CODES[code].status;
  const message = err.code && ERROR_CODES[err.code] ? err.message : ERROR_CODES.INTERNAL_ERROR.message;

  res.status(status).json({
    error: {
      code,
      message,
      status,
    },
  });
};
