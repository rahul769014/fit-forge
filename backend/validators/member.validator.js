import AppError from '../utils/AppError.js';

const PHONE_REGEX = /^[+\d][\d\s()-]{6,19}$/;
const RASTER_DATA_URI_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_PHOTO_DATA_URI_LENGTH = 700000;
const MAX_PHOTO_URL_LENGTH = 500;

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function validateUpdateMemberProfileInput(body = {}) {
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  if (fullName.length < 2 || fullName.length > 100) {
    throw new AppError(
      'Full name must be between 2 and 100 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }

  let phone;
  if (Object.prototype.hasOwnProperty.call(body, 'phone')) {
    if (body.phone === null || body.phone === '') {
      phone = '';
    } else if (typeof body.phone === 'string') {
      const trimmedPhone = body.phone.trim();
      if (trimmedPhone.length > 0) {
        if (trimmedPhone.length > 20 || !PHONE_REGEX.test(trimmedPhone)) {
          throw new AppError(
            'Please provide a valid phone number (7–20 digits and + - ( ) characters).',
            400,
            'VALIDATION_ERROR'
          );
        }
      }
      phone = trimmedPhone;
    } else {
      throw new AppError('Phone number must be a text value.', 400, 'VALIDATION_ERROR');
    }
  }

  let profilePhoto;
  if (Object.prototype.hasOwnProperty.call(body, 'profilePhoto')) {
    if (body.profilePhoto === null || body.profilePhoto === '') {
      profilePhoto = '';
    } else if (typeof body.profilePhoto === 'string') {
      const trimmedPhoto = body.profilePhoto.trim();
      if (trimmedPhoto.length === 0) {
        profilePhoto = '';
      } else if (trimmedPhoto.startsWith('data:')) {
        if (
          trimmedPhoto.length > MAX_PHOTO_DATA_URI_LENGTH ||
          !RASTER_DATA_URI_REGEX.test(trimmedPhoto)
        ) {
          throw new AppError(
            'Profile photo must be a PNG, JPEG, or WebP image under 500 KB.',
            400,
            'VALIDATION_ERROR'
          );
        }
        profilePhoto = trimmedPhoto;
      } else if (trimmedPhoto.length <= MAX_PHOTO_URL_LENGTH && isValidHttpUrl(trimmedPhoto)) {
        profilePhoto = trimmedPhoto;
      } else {
        throw new AppError(
          'Profile photo must be a valid PNG, JPEG, or WebP upload or HTTP(S) URL.',
          400,
          'VALIDATION_ERROR'
        );
      }
    } else {
      throw new AppError('Profile photo must be a valid image or URL.', 400, 'VALIDATION_ERROR');
    }
  }

  return { fullName, phone, profilePhoto };
}
