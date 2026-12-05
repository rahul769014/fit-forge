import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/tokens.js';

export async function requireAuth(req, _res, next) {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHENTICATED'));
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      return next(new AppError('Invalid or expired session.', 401, 'UNAUTHENTICATED'));
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      return next(new AppError('Account not found or inactive.', 401, 'UNAUTHENTICATED'));
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

export function requireVerifiedEmail(req, _res, next) {
  if (!req.user?.isEmailVerified) {
    return next(
      new AppError(
        'Please verify your email address to access this resource.',
        403,
        'EMAIL_NOT_VERIFIED'
      )
    );
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHENTICATED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          'You do not have permission to perform this action.',
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}
