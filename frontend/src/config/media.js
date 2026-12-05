import heroGymFloor from '../assets/images/hero/hero-gym-floor.jpeg';
import aboutTurfTraining from '../assets/images/about/about-turf-training.jpeg';
import olympicStrengthFloor from '../assets/images/facilities/olympic-strength-floor.jpeg';
import conditioningTurfDeck from '../assets/images/facilities/conditioning-turf-deck.jpeg';
import recoveryMobilitySuite from '../assets/images/facilities/recovery-mobility-suite.jpeg';
import headCoachPortrait from '../assets/images/coach/head-coach-portrait.jpeg';

/**
 * Centralized Stitch photographic asset registry.
 * Source files copied verbatim from design-preference/stitch_fitforge_gym_website_ui_ux/
 * into structured folders under frontend/src/assets/images/.
 */
export const SITE_MEDIA = {
  heroFloor: {
    id: 'hero-floor',
    src: heroGymFloor,
    alt: 'Fit Forge dark industrial strength and conditioning gym floor',
    aspectClass: 'min-h-[360px]',
    objectPositionClass: 'object-center',
    stitchSource: 'fitforge_homepage/code.html',
  },
  aboutTurf: {
    id: 'about-turf',
    src: aboutTurfTraining,
    alt: 'Athletes training with kettlebells and sleds on the Fit Forge turf track',
    aspectClass: 'aspect-[4/3]',
    objectPositionClass: 'object-center',
    stitchSource: 'fitforge_homepage/code.html & fitforge_about/code.html',
  },
  facilities: [
    {
      id: 'facility-strength',
      src: olympicStrengthFloor,
      alt: 'Olympic lifting platform with calibrated plates',
      aspectClass: 'aspect-[4/3]',
      objectPositionClass: 'object-center',
      stitchSource: 'fitforge_homepage/code.html & fitforge_about/code.html',
    },
    {
      id: 'facility-conditioning',
      src: conditioningTurfDeck,
      alt: 'Conditioning zone with curved treadmills and rowers',
      aspectClass: 'aspect-[4/3]',
      objectPositionClass: 'object-center',
      stitchSource: 'fitforge_homepage/code.html & fitforge_about/code.html',
    },
    {
      id: 'facility-recovery',
      src: recoveryMobilitySuite,
      alt: 'Quiet mobility and recovery lounge',
      aspectClass: 'aspect-[4/3]',
      objectPositionClass: 'object-center',
      stitchSource: 'fitforge_homepage/code.html & fitforge_about/code.html',
    },
  ],
  coachPortrait: {
    id: 'coach-portrait',
    src: headCoachPortrait,
    alt: 'Strength coach standing beside a squat rack at Fit Forge',
    aspectClass: 'aspect-[3/4]',
    objectPositionClass: 'object-top',
    stitchSource: 'fitforge_homepage/code.html',
  },
};
