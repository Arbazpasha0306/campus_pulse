import { ALL_ROLES } from '../config/constants.js';
import {
  assertNoErrors,
  validateEnum,
  validateRequiredString,
} from './common.js';

export function validateParseNoticePayload(body = {}) {
  const errors = {};
  const rawText = validateRequiredString(body.rawText ?? body.raw_text, 'rawText', errors, {
    min: 20,
    max: 15000,
  });

  let preferredModuleType = null;
  if (body.preferredModuleType || body.preferred_module_type) {
    preferredModuleType = validateEnum(
      body.preferredModuleType || body.preferred_module_type,
      ['announcement', 'event', 'placement'],
      'preferredModuleType',
      errors
    );
  }

  assertNoErrors(errors);
  return { rawText, preferredModuleType };
}

export function validateUserRolePayload(body = {}) {
  const errors = {};
  const role = validateEnum(body.role, ALL_ROLES, 'role', errors);
  if (!role && !errors.role) {
    errors.role = 'role is required';
  }
  assertNoErrors(errors);
  return { role };
}
