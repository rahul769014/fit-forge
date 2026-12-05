---
name: "FitForge — Athletic Dark System"
description: "High-contrast dark charcoal fitness design system with vibrant ember-orange accents, bold geometric display typography, and structured card surfaces."
---

## Overview

FitForge is a modern, high-energy strength and conditioning club built for athletes and everyday members alike. The design system pairs deep charcoal surfaces with crisp white typography and a restrained, high-impact ember-orange accent. Every surface relies on subtle tonal stepping and hairline borders rather than heavy shadows or decorative gradients, keeping focus on photography, clear membership comparisons, and frictionless account management.

## Colors

The palette is dark-first, anchored in deep obsidian near-black backgrounds (`#09090B`) and dark slate card surfaces (`#111216` to `#282A33`) to prevent halation and let gym photography stand out. Vibrant ember-orange (`#DF3700` / `#FF562A`) is reserved strictly for primary calls to action, active navigation indicators, and the recommended membership tier. Semantic status colors (`success`, `warning`, `error`) are used exclusively for membership and payment states.

```yaml
colors:
  primary: "#DF3700"
  on-primary: "#060606"
  primary-container: "#FF562A"
  on-primary-container: "#09090B"
  secondary: "#282A33"
  on-secondary: "#FFFFFF"
  surface: "#09090B"
  surface-container-low: "#111216"
  surface-container: "#17181D"
  surface-container-high: "#1F2128"
  surface-container-highest: "#282A33"
  on-surface: "#F5F5F7"
  on-surface-variant: "#A1A3AD"
  outline: "#3A3D47"
  outline-variant: "#262830"
  success: "#22C55E"
  on-success: "#0B1F12"
  warning: "#F59E0B"
  on-warning: "#1F1402"
  error: "#EF4444"
  on-error: "#1C1C1C"
  scrim: "#000000"
```

## Typography

Afacad Flux drives display and section headlines with tight tracking and strong athletic presence. Instrument Sans handles all UI labels, body copy, and form controls for high legibility on dark surfaces. Spline Sans Mono is reserved for transaction IDs, dates, and tabular pricing figures.

```yaml
typography:
  display-xl:
    fontFamily: "Afacad Flux"
    fontSize: 64px
    fontWeight: 700
    lineHeight: 68px
    letterSpacing: -1.5px
  display-xl-mobile:
    fontFamily: "Afacad Flux"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.75px
  display-lg:
    fontFamily: "Afacad Flux"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Afacad Flux"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Afacad Flux"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Afacad Flux"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Afacad Flux"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop marketing and membership pages use a centered 12-column grid with a `1280px` max width and `24px` gutters. The member dashboard pairs a fixed `260px` sidebar with a fluid content canvas. On tablet (`768px`) and mobile (`390px`), multi-column grids collapse to single-column stacks, the dashboard sidebar collapses into a top bar with a slide-over drawer, and section padding steps down from `80px` to `48px`.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
  section: 80px
```

## Elevation & Depth

Depth is communicated through tonal surface stepping (`surface` → `surface-container-low` → `surface-container` → `surface-container-high`) paired with `1px` low-contrast `outline-variant` borders. Drop shadows are omitted on cards to keep the dark UI crisp; only modals and dropdowns use a subtle dark scrim. Recommended membership cards use a `primary` border highlight rather than a heavy glow.

## Shapes

Cards and containers use clean `12px` (`md`) or `16px` (`lg`) corners to feel modern and approachable without looking soft. Buttons, inputs, and badges use `8px` (`DEFAULT`) or `9999px` (`full`) pill shapes for status tags.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp and athletic. Hover states on buttons and cards transition border color, surface tone, or subtle upward translation (`-2px`) within `150ms`. No looping decorative animations are used.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, motivating, and grounded. Speak like a seasoned strength coach—clear, confident, and free of hype or SaaS jargon.
- **Capitalisation:** Sentence case for body copy, form labels, and descriptions; title case for navigation links, plan names, and primary CTAs.
- **Terminology:** Use "Membership" (not "Subscription"), "Member" (not "User"), "Renew Membership" (not "Resubscribe"), and "Coach" (not "Instructor").
- **Action labels:** Verb-first outcomes such as `Explore Memberships`, `Select Plan`, `Create Account`, and `Continue to Payment`.
- **States:** Empty, expired, and failed states clearly explain what happened and offer one direct next action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
