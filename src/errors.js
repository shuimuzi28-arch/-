(function (root, factory) {
  const api = factory();
  root.PW = root.PW || {};
  root.PW.Errors = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  class AppError extends Error {
    constructor(message, code, details) {
      super(message);
      this.name = 'AppError';
      this.code = code || 'APP_ERROR';
      this.details = details || null;
    }
  }

  class ValidationError extends AppError {
    constructor(message, details) {
      super(message, 'VALIDATION_ERROR', details);
      this.name = 'ValidationError';
    }
  }

  class NotFoundError extends AppError {
    constructor(message, details) {
      super(message, 'NOT_FOUND', details);
      this.name = 'NotFoundError';
    }
  }

  class StorageError extends AppError {
    constructor(message, details) {
      super(message, 'STORAGE_ERROR', details);
      this.name = 'StorageError';
    }
  }

  return { AppError, ValidationError, NotFoundError, StorageError };
});
