import { validateUpdateMemberProfileInput } from '../validators/member.validator.js';

function serializeMemberProfile(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    profilePhoto: user.profilePhoto || '',
    role: user.role,
    isEmailVerified: Boolean(user.isEmailVerified),
    createdAt: user.createdAt,
  };
}

export function getMemberProfile(req, res) {
  return res.status(200).json({
    success: true,
    data: serializeMemberProfile(req.user),
  });
}

export async function updateMemberProfile(req, res, next) {
  try {
    const { fullName, phone, profilePhoto } = validateUpdateMemberProfileInput(req.body);

    req.user.fullName = fullName;
    if (phone !== undefined) {
      req.user.phone = phone;
    }
    if (profilePhoto !== undefined) {
      req.user.profilePhoto = profilePhoto;
    }

    await req.user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: serializeMemberProfile(req.user),
    });
  } catch (error) {
    return next(error);
  }
}
