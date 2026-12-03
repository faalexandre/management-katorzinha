---
name: Katorzinha
description: A botanical folio for managing dehydrated-product sales and expenses.
colors:
  desert-50: "#fefbec"
  desert-100: "#fcf4c9"
  desert-200: "#f8e78f"
  desert-300: "#f5d554"
  desert-400: "#f2c32d"
  desert-500: "#eba415"
  desert-600: "#d07e0f"
  desert-700: "#ad5a10"
  desert-800: "#8d4613"
  desert-900: "#743a13"
  desert-950: "#421d06"
  semantic-success: "#365c46"
  semantic-error: "#b64635"
  semantic-info: "#41647a"
typography:
  display:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "clamp(32px, 3vw, 43px)"
    fontWeight: 400
    lineHeight: 1.05
  title:
    fontFamily: "IM Fell English, Georgia, serif"
    fontSize: "26px"
    fontWeight: 400
  body:
    fontFamily: "Source Sans 3, Segoe UI, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  label:
    fontFamily: "Source Sans 3, Segoe UI, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    letterSpacing: "0.12em"
rounded:
  square: "0px"
  field: "4px"
components:
  nav-active:
    backgroundColor: "{colors.desert-50}"
    textColor: "{colors.desert-800}"
    rounded: "{rounded.square}"
    padding: "9px 11px"
  product-plate-selected:
    backgroundColor: "{colors.desert-100}"
    textColor: "{colors.desert-950}"
    rounded: "{rounded.square}"
    padding: "12px 13px 14px"
---

# Design System: Katorzinha

## Overview

**Creative North Star: "Botanical Folio"**

Katorzinha's interface treats a small-business dashboard like a working folio of botanical product plates: measured, tactile, and easy to scan. Engraved-feeling serif lettering carries product names and major headings; Source Sans 3 keeps navigation, figures, and instructions practical.

The interface is intentionally flat. Pale desert paper, toasted orange, and fine golden rules provide structure without decorative depth. Dashboard totals, product plates, sales, customer balances, reports, and tickets are derived from records saved by the user; empty states replace invented examples.

**Key Characteristics:**
- User-catalog products, optional photos, and aligned folio plates.
- A desert palette with deep orange wayfinding, golden accents, and separate semantic status colors.
- Flat surfaces, crisp borders, and clear separation between each operational workflow.

## Colors

The palette pairs desert-50 paper with desert-800 navigation and desert-700 actions. Desert-100 through desert-300 support surfaces and rules; semantic green, red, and blue remain reserved for status.

### Primary
- **Desert 700** (#ad5a10): Primary actions, chart bars, and key links.
- **Desert 800** (#8d4613): Navigation, secondary text, and selected-state text.
- **Desert 950** (#421d06): Primary text.

### Secondary
- **Desert 400** (#f2c32d): Supporting chart and progress accents.
- **Desert 200–300** (#f8e78f–#f5d554): Soft surfaces and decorative rules.

### Neutral
- **Desert 50** (#fefbec): Page and main panel backgrounds.
- **Desert 100** (#fcf4c9): Highlighted summaries and selected surfaces.
- **Desert 600** (#d07e0f): Form-control borders.

### Semantic
- **Success Green** (#365c46), **Error Red** (#b64635), and **Info Blue** (#41647a) remain reserved for status.

## Typography

- **Display Font:** IM Fell English (with Georgia, serif fallback)
- **Body Font:** Source Sans 3 (with Segoe UI, sans-serif fallback)
- **Label Font:** Source Sans 3
- **Ticket Font:** Courier New, monospace, reserved for printed receipt details.

**Character:** IM Fell English gives the dashboard an archival, print-inspired voice. Source Sans 3 keeps functional text clean and legible without competing with the display face.

### Hierarchy
- **Display** (400, `clamp(32px, 3vw, 43px)`, 1.05 line-height): Main page headings.
- **Headline** (400, 26px): Major section titles.
- **Title** (400, 20–24px): Panel headings and italic product names.
- **Body** (400, 15px): Instructions, summaries, and everyday content; keep long measures near 65–75ch.
- **Label** (700, 11–12px, tracked): Compact categories and navigation metadata.

## Layout

The desktop shell uses a fixed 252px navigation rail beside a centered workspace capped at 1500px. The workspace uses generous 36px horizontal padding at wide widths and tightens below 1100px. At 760px and below, the rail becomes a horizontally scrollable top navigation; product plates remain in a horizontal scroller so their shared scale is preserved. At 420px, headings and summary content stack for narrow screens.

Use the existing spacing rhythm rather than introducing a second scale: 16–22px separates related dashboard regions, while panels use roughly 20–23px internal padding.

## Elevation & Depth

The system has no drop shadows. Depth comes from full one-pixel desert-200 rules, restrained background changes between paper surfaces, and clear spacing. Preserve the flat treatment at rest; use color and border changes for selected and hover states.

## Shapes

Panels, product plates, and navigation items use square corners. Form controls may use the existing DaisyUI 4px field radius. Thin full outlines define the folio surfaces; avoid one-sided accent rails and rounded-card treatments.

## Components

### Buttons
- **Shape:** Square corners.
- **Secondary:** The “Registrar despesa” link uses a desert-700 outline and text on the paper surface.
- **Hover / Focus:** Hover inverts the outline link to desert-700; keyboard focus uses a 3px desert-700 outline.

### Cards / Containers
- **Corner Style:** Square.
- **Background:** Desert 50 or Desert 100 according to role.
- **Shadow Strategy:** None; separate content with borders and spacing.
- **Border:** Full 1px desert-200 rule.
- **Internal Padding:** About 20–23px for panels; 12–14px for product plates.

### Inputs / Fields
- **Style:** Use the existing DaisyUI form controls with a 4px field radius.
- **Focus:** Keep the global 3px desert-700 `:focus-visible` outline; reserve red for errors.

### Navigation
- Desktop uses a deep-green fixed rail with a paper-filled active link. Mobile uses a horizontally scrollable green header with a paper-filled active item. Dashboard, products, sales, expenses, customer debts, reports, ticket printing, and settings are functional routes.

### Product Plates
Selectable catalog products use the user's photo when available, otherwise a restrained botanical mark. Plates share a baseline and selected sage surface; selection filters the monthly sales chart. No sample products or sales are inserted.

## Do's and Don'ts

### Do:
- **Do** preserve IM Fell English for display and Source Sans 3 for functional text.
- **Do** keep product plates aligned and use the same visual scale across actual catalog entries.
- **Do** derive sales, collections, expenses, customer balances, and reports from shared app state.
- **Do** show useful empty states instead of synthetic business figures.

### Don't:
- **Don't** present invented sales, products, or debts as persisted business records.
- **Don't** add decorative shadows, gradients, or broad rounded cards to the flat folio surfaces.
