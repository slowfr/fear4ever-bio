# Graphic Mark & Texture Rules

## Rotation
- Rotation (at most `+-7` degrees) is allowed only on annotations, circular stamps (up to `-12` degrees for the hero presence stamp), and tape strips.
- Never rotate headings, buttons, navigation links, body copy, or form fields.

## Annotations
- Every annotation must state a true fact about the owner, site, or location (for example `"2 = too"`, `"44.17N 28.64E"`, `"vix2powered / slowframes"`).
- No invented filler labels, fake telemetry, or fictional metrics.

## Layout, Interaction & Density
- All decorative marks and annotations are `pointer-events: none` and `aria-hidden="true"`.
- Marks must never overlap readable text, headings, or clickable controls.
- Keep visible decorative marks bounded: at most `6` marks visible at `1440px` and at most `3` marks visible at `390px`.
- Static textures (`.halftone`, `.grain`, top ruler ticks) remain non-fixed and free of `backdrop-filter`, `blur`, `mix-blend-mode`, shadows, or text gradients.
