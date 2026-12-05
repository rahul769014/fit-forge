import MembershipPlan from '../models/MembershipPlan.js';
import AppError from '../utils/AppError.js';

export async function getPlans(_req, res, next) {
  try {
    const plans = await MembershipPlan.find({ isActive: true }).sort({
      displayOrder: 1,
      durationMonths: 1,
    });

    return res.status(200).json({
      success: true,
      data: {
        plans,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPlanBySlug(req, res, next) {
  try {
    const slug = typeof req.params.slug === 'string' ? req.params.slug.trim().toLowerCase() : '';
    const plan = await MembershipPlan.findOne({ slug, isActive: true });

    if (!plan) {
      return next(new AppError('Membership plan not found.', 404, 'PLAN_NOT_FOUND'));
    }

    return res.status(200).json({
      success: true,
      data: {
        plan,
      },
    });
  } catch (error) {
    return next(error);
  }
}
