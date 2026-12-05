export class AppError extends Error {
  constructor(code, message, fieldErrors = {}) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}
