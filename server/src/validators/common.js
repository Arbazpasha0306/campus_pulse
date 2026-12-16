import { validationError } from '../utils/errors.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cleanString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateRequiredString(value, field, errors, { min = 1, max = 500 } = {}) {
  const str = cleanString(value);
  if (!str || str.length < min) {
    errors[field] = `${field} must be at least ${min} character(s)`;
    return '';
  }
  if (str.length > max) {
    errors[field] = `${field} must be at most ${max} character(s)`;
    return str;
  }
  return str;
}

export function validateOptionalString(value, field, errors, { max = 500 } = {}) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string') {
    errors[field] = `${field} must be a string`;
    return '';
  }
  const str = value.trim();
  if (str.length > max) {
    errors[field] = `${field} must be at most ${max} character(s)`;
  }
  return str;
}

export function validateEmail(value, field, errors) {
  const email = cleanString(value).toLowerCase();
  if (!email || email.length > 254 || !EMAIL_REGEX.test(email)) {
    errors[field] = 'Please provide a valid email address';
    return '';
  }
  return email;
}

export function validatePassword(value, field, errors) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 128) {
    errors[field] = 'Password must be between 8 and 128 characters';
    return '';
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    errors[field] = 'Password must contain at least one letter and one number';
    return '';
  }
  return value;
}

export function validateEnum(value, allowed, field, errors, defaultValue = null) {
  if ((value === undefined || value === null || value === '') && defaultValue !== null) {
    return defaultValue;
  }
  if (!allowed.includes(value)) {
    errors[field] = `${field} must be one of: ${allowed.join(', ')}`;
    return defaultValue;
  }
  return value;
}

export function validateIsoDate(value, field, errors, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) errors[field] = `${field} is required`;
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    errors[field] = `${field} must be a valid ISO-8601 date/time`;
    return null;
  }
  return parsed.toISOString();
}

export function validateOptionalPositiveInt(value, field, errors) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    errors[field] = `${field} must be a positive integer`;
    return null;
  }
  return num;
}

export function validateBooleanFlag(value, defaultValue = 0) {
  if (value === undefined || value === null) return defaultValue;
  return value === true || value === 1 || value === '1' || value === 'true' ? 1 : 0;
}

export function assertNoErrors(errors) {
  if (Object.keys(errors).length > 0) {
    throw validationError(errors);
  }
}

export function sanitizeFilename(name) {
  const base = (name || 'file').split(/[\\/]/).pop() || 'file';
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}
