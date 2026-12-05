/**
 * Configurable club copy and pending-approval business details.
 * Owner-specific details (address, phone, hours, prices) remain configurable
 * here without inventing unverified facts or exposing raw technical tokens.
 */
export const BRAND_INFO = {
  name: 'Fit Forge',
  legalName: 'Fit Forge',
  tagline:
    'Strength, conditioning, and recovery club built for consistent training with transparent online memberships.',
};

export const CONTACT_PLACEHOLDERS = {
  address: 'Club street address will be published prior to opening.',
  phone: 'Phone line opening soon',
  email: 'Official contact email opening soon',
  hours: 'Staffed hours will be announced before launch.',
  socials: ['Instagram', 'YouTube', 'X'],
  mapNote: 'Interactive club location map will appear once the physical address is finalized.',
};

export const HOME_PLACEHOLDERS = {
  heroHeadline: 'Strength training built for consistency.',
  heroSubtitle:
    'Dedicated Olympic strength floor, conditioning turf, and recovery lounge with transparent 1-month, 6-month, and 1-year INR memberships.',
  stats: [
    {
      icon: 'calendar',
      title: 'Flexible Durations',
      subtitle: 'Choose 1, 6, or 12-month membership plans.',
      authTo: '/dashboard/plans',
      guestTo: '/plans',
    },
    {
      icon: 'rupee',
      title: 'Transparent INR Pricing',
      subtitle: 'Upfront rates in ₹ with zero hidden fees.',
      authTo: '/dashboard/plans',
      guestTo: '/plans',
    },
    {
      icon: 'qr',
      title: 'Instant QR Check-In',
      subtitle: 'Digital member pass for fast front-desk entry.',
      authTo: '/dashboard/membership',
      guestTo: '/login',
    },
    {
      icon: 'refresh',
      title: 'No Auto-Debit Lock-In',
      subtitle: 'One-time payments with manual renewals.',
      authTo: '/dashboard/plans',
      guestTo: '/plans',
    },
  ],
  aboutHeadline: 'Built for serious strength, steady conditioning, and simple memberships.',
  aboutBody:
    'Fit Forge brings together dedicated lifting platforms, conditioning lanes, and quiet recovery spaces alongside clear online registration and member self-service.',
  aboutHighlights: [
    {
      title: 'Structured Training Zones',
      description: 'Dedicated areas for Olympic strength work, conditioning intervals, and mobility.',
    },
    {
      title: 'Transparent Plans',
      description: 'Join online in minutes with instant backend-verified membership activation.',
    },
  ],
  facilitiesSectionTitle: 'Three dedicated training zones',
  facilitiesSectionSubtitle:
    'Every membership includes access to our strength floor, conditioning deck, and recovery suite.',
  facilities: [
    {
      title: 'Olympic Strength Floor',
      description:
        'Power racks, lifting platforms, calibrated barbells, and free weights arranged for uninterrupted compound training.',
    },
    {
      title: 'Conditioning & Turf Deck',
      description:
        'Curved treadmills, indoor rowers, and turf lanes built for metabolic conditioning and interval work.',
    },
    {
      title: 'Mobility & Recovery Suite',
      description:
        'Dedicated floor mats, stretching bays, and quiet recovery space to support long-term training consistency.',
    },
  ],
  coachingSection: {
    headline: 'Coached with fundamentals at the center',
    description:
      'Informational overview of floor coaching at Fit Forge. Individual coach profiles and credentials will be published as the coaching roster is finalized.',
    highlights: [
      {
        title: 'Movement Fundamentals',
        description: 'Practical form guidance across squats, presses, hinges, and pulls.',
      },
      {
        title: 'Program Structure',
        description: 'Clear progression focused on sustainable strength and conditioning.',
      },
      {
        title: 'Recovery Balance',
        description: 'Consistent mobility and workload pacing for long-term progress.',
      },
    ],
  },
  testimonials: [
    {
      quote:
        'Verified member stories and training experiences will be featured here once Fit Forge opens to founding members.',
      author: 'Founding Member Reviews',
      meta: 'Coming Soon · Yearly & Half-Yearly Tiers',
    },
    {
      quote:
        'Clear training zones, online Razorpay checkout, and a digital QR member pass built into one streamlined experience.',
      author: 'Member Portal Preview',
      meta: 'Online Onboarding & Manual Renewal',
    },
    {
      quote:
        'Owner-verified member testimonials and community highlights will be added directly after club launch.',
      author: 'Community Highlights',
      meta: 'Pending Post-Launch Feedback',
    },
  ],
};

export const ABOUT_CONTENT = {
  heroHeadline: 'Built for people who treat training as a daily craft.',
  heroBody:
    'Fit Forge is designed as a focused strength, conditioning, and recovery club with spacious training zones and straightforward digital membership management.',
  missionBody:
    'To provide dedicated strength equipment, balanced conditioning spaces, and clear, honest memberships without complicated contracts or hidden fees.',
  visionBody:
    'A training environment where newcomers learn solid movement patterns alongside experienced lifters, measuring steady progress in strength and longevity.',
  reasons: [
    {
      icon: 'qr_code_2',
      title: 'Instant Digital Pass',
      description: 'Check in with your member QR code right from your dashboard.',
    },
    {
      icon: 'tune',
      title: 'Purpose-Built Floor',
      description: 'Separated strength, cardio, and recovery zones built for flow.',
    },
    {
      icon: 'verified',
      title: 'Coaching Guidance',
      description: 'Informational floor coaching principles focused on form and safety.',
    },
    {
      icon: 'receipt_long',
      title: 'Transparent Billing',
      description: 'Three clear INR tiers with manual renewals and Razorpay receipts.',
    },
  ],
};

export const FALLBACK_PLANS_PLACEHOLDER = [
  {
    id: 'placeholder-monthly',
    slug: 'monthly',
    name: 'Monthly Membership',
    durationMonths: 1,
    durationLabel: '1 Month',
    currency: 'INR',
    priceInPaise: 0,
    description: 'Flexible short-term 1-month access with upfront INR checkout.',
    inclusions: [
      'Strength floor & cardio deck access',
      'Digital member QR card & online portal',
      'No automatic recurring charges',
    ],
    isRecommended: false,
    isPlaceholder: true,
  },
  {
    id: 'placeholder-half-yearly',
    slug: 'half-yearly',
    name: 'Half-Yearly Membership',
    durationMonths: 6,
    durationLabel: '6 Months',
    currency: 'INR',
    priceInPaise: 0,
    description: 'Six-month training commitment designed for a complete strength cycle.',
    inclusions: [
      'Full 6-month training & recovery access',
      'Early manual renewal queues seamlessly',
      'Complete payment history in member portal',
    ],
    isRecommended: false,
    isPlaceholder: true,
  },
  {
    id: 'placeholder-yearly',
    slug: 'yearly',
    name: 'Yearly Membership',
    durationMonths: 12,
    durationLabel: '1 Year',
    currency: 'INR',
    priceInPaise: 0,
    description: 'Full-year membership built for uninterrupted long-term consistency.',
    inclusions: [
      '12 months continuous access across all zones',
      'Instant backend-verified pass activation',
      'Simple self-service renewal & cancellation tools',
    ],
    isRecommended: true,
    isPlaceholder: true,
  },
];
