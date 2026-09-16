# Cue Design System

**Cue** is an AI-powered assistive navigation system for people who are blind or have low vision. A phone camera reads the surroundings, detects obstacles, and Cue speaks short voice alerts so the user can decide where to move — especially on unfamiliar or crowded routes.

- **Promise:** *Guiding you. Every step.*
- **Character:** Calm. Reliable. Accessible.
- **Primary user:** partially or fully blind people aged roughly 18–25 who currently rely on a cane or another person to navigate unfamiliar places.
- **Outcome the product is trying to create:** less dependency, more confidence — moving from place to place safely and independently.

## Sources this system was built from

| Source | What it gave us |
| --- | --- |
| `uploads/WhatsApp Image 2026-09-06 at 4.15.26 PM.jpeg` — the Cue colour-palette sheet | The complete colour system with hex values and usage notes, the logo lockup and tagline, measured contrast ratios, the two optional gradients, the button/label/icon specimens, and one small app mock (navy app bar, teal "Listening…" banner, red/green alert rows). Kept at `assets/brand-sheet-source.png`. |
| `uploads/Primary font - Bitter/` | A Google Fonts bundle labelled "Primary font — Bitter". Contains **Bitter**, plus Albert Sans, Inter, Open Sans and Poppins. |
| `uploads/Secondary font Caacupe_One/` | A Google Fonts bundle labelled "Secondary font — Caacupe One". Contains **Caacupe One**, plus the same extra families. |
| Product brief (chat) | Goal, primary user, what the product does, how it solves the problem, value proposition. |

No codebase, Figma file, deck or production screens were provided. Everything beyond the palette sheet's own specimens is an extension of that sheet's vocabulary, flagged where it appears.

**Logo:** the wordmark, mark and tagline were extracted from the supplied palette sheet by cropping — no mark was drawn or reconstructed. They are raster PNGs; vector (SVG) originals are still needed.

---

## Index

| Path | What it is |
| --- | --- |
| `styles.css` | The single entry point consumers link. `@import` lines only. |
| `tokens/` | `fonts.css`, `colors.css`, `typography.css`, `spacing.css`, `elevation.css`, `motion.css`, `base.css` |
| `components/core/` | Icon, Button, IconButton, Card, Badge |
| `components/forms/` | Input, Switch, Checkbox |
| `components/feedback/` | StatusAlert, VoiceStatus |
| `components/navigation/` | AppBar, TabBar, ListRow |
| `ui_kits/cue-app/` | Click-through recreation of the Cue mobile app (see its own README) |
| `guidelines/*.card.html` | Foundation specimen cards shown in the Design System tab |
| `assets/` | Logo crops (lockup, mark, inverse, transparent), the source palette sheet, webfonts |
| `SKILL.md` | Agent-skill entry point |

### Components

Core: **Icon**, **Button**, **IconButton**, **Card**, **Badge**.
Forms: **Input**, **Switch**, **Checkbox**.
Feedback: **StatusAlert**, **VoiceStatus**.
Navigation: **AppBar**, **TabBar**, **ListRow**.

Each component directory holds `<Name>.jsx`, `<Name>.d.ts` (props contract) and `<Name>.prompt.md` (what & when, plus a usage example), with one `@dsCard` HTML per directory showing its states.

**Intentional additions.** No component library was supplied, so this is a from-scratch set sized to the product's needs. Two entries are product-specific rather than generic: **StatusAlert** (the obstacle / caution / clear-path row that is the heart of the app, taken directly from the palette sheet's mock) and **VoiceStatus** (the teal "Listening…" banner from the same mock). **Icon** exists as a thin wrapper over the Lucide outline set — see Iconography.

---

## Content fundamentals

Cue's copy is spoken as often as it is read. Everything is written to be understood the first time, at walking speed, by someone who cannot see the screen.

**Tone.** Calm, factual, never dramatic. Cue reports the world; it does not perform urgency. "Chair detected 2 meters ahead." not "Careful!! Obstacle!!".

**Person.** Speak to the user as **you**. Cue refers to itself as **we** in reassuring moments ("We're guiding you ahead.") and by name in explanatory copy ("Cue needs the camera to detect obstacles"). Never "I".

**Sentence shape.** Status first, detail second, distance last:
- *Obstacle Ahead* → "Chair detected 2 meters ahead."
- *Path Clear* → "You can continue straight."
- *Crowded Area* → "Slow down, several people nearby."

Titles are two or three words. Detail lines are one short sentence, under twelve words, ending in a full stop. Numbers are digits ("2 meters", "8 min"), never words.

**Casing.** Status titles use Title Case ("Obstacle Ahead", "Path Clear") — they are labels, and they match the palette sheet. Everything else is sentence case: buttons ("Start guiding", "Add a place"), settings ("Voice alerts"), body copy. Overlines are the only all-caps text, and only in the visual UI — never in spoken strings.

**Buttons.** Verb + object, two or three words: "Start guiding", "Add a place", "Repeat", "Sign out". No "Click here", no "Submit".

**Safety words are reserved.** "Danger", "safe" and "clear" mean exactly one thing each and are never used loosely in marketing copy. Never promise certainty — Cue "helps you decide where to move", it does not "keep you safe".

**Accessibility in copy.** Every colour signal is duplicated in words. Every icon-only control has a spoken label. Alert text is written so that reading it aloud, alone, is enough — screen copy and voice string are the same sentence.

**No emoji, anywhere.** Not in product UI, not in marketing. Screen readers announce them awkwardly and they undercut a calm tone. Decorative unicode (arrows, bullets, dingbats) is likewise avoided; use a Lucide glyph or a word.

---

## Visual foundations

**The three-colour idea.** Deep Navy `#0F1F3D` carries structure — headers, primary buttons, brand. Teal `#1A7F8F` means *the system is active*: listening, speaking, learning a route. Warm Amber `#FFB703` is attention: warnings, focus rings, the active-tab underline. Red `#D64545` and Green `#2E8B70` are strictly semantic — obstacle and clear path. Nothing else in the product is red or green.

**Backgrounds.** Soft off-white `#F6F8FB` pages, white cards. Flat colour, always. No photography, no illustration, no texture, no pattern, no noise or grain. The two gradients on the palette sheet (navy→teal, amber→amber-light) are marked optional and are used only in hero areas and marketing highlights — never behind text in the app, never on a card. When an image ever sits under text, a navy scrim (`--gradient-scrim`) goes between them rather than a soft blur.

**Type.** Bitter (slab serif) for headings — trustworthy, sturdy, set tight at −0.01em. Albert Sans for body, labels and all UI text — open apertures, excellent at small sizes. Caacupe One for the tagline and brand-voice display moments only, never for UI. Body is 17px at 1.55 line height; nothing in the product goes below 13px, and nothing interactive below 15px.

**Spacing and layout.** 4px base scale. 16px screen padding, 16px card padding, 16px between stacked cards, 20–24px inside larger cards, 48px between page sections. Content columns cap at 640px. Touch targets are **56px minimum** — deliberately above the 44px floor, because the user may be tapping without looking. The app bar is fixed at the top and the tab bar fixed at the bottom; the middle scrolls.

**Corners.** Cards 16px, fields 12px, small chips 8px, phone/sheet 28px. Every button and badge is a full pill (999px). No square corners anywhere.

**Cards.** White fill, 1px `#DFE4EC` hairline border, 16px radius, and a low navy-tinted shadow (`0 2px 6px rgba(15,31,61,.08)`). Shadows are never black and never large; two elevation levels in one view is the maximum. Lists live in a padding-less card so hairline dividers reach the card edge. No coloured left-border accent stripes.

**Shadows vs. borders.** Elevation for things that float above the page (cards, sheets, the pulsing voice banner); borders for things that sit in the page (fields, dividers). Inputs use a 2px border, not a shadow.

**Icon discs.** The recurring motif from the mock: a circular disc behind an outline glyph — solid colour with a 6px soft ring for status alerts (red, amber, green), a pale tint (navy-050 / teal-050 / amber-050) for list rows.

**Hover.** Fills step one shade darker (navy → `#1B3159`, teal → `#166C79`); transparent controls pick up a `#EBEFF5` wash; cards lift 1px and go from shadow-sm to shadow-md. No opacity fades on interactive elements — dimming reduces contrast, which this product cannot afford.

**Press.** Scale to 98.5% plus the next darker shade. Rows flash `#F6F8FB`. No ripples.

**Focus.** A 3px amber ring at 2px offset, on every interactive element, always visible — never removed, never replaced with a subtle border. Keyboard and switch-control users are first-class here.

**Motion.** Purposeful and short: 120ms for control state, 200ms for surfaces, 320ms for screen transitions, all on `cubic-bezier(.2,.8,.2,1)`. Fades and small translations only — no bounce, no spring, no parallax. The one continuous animation in the product is the expanding ring on the voice banner (1600ms, infinite), which signals "listening". Everything, including that ring, stops under `prefers-reduced-motion`.

**Transparency and blur.** Almost never. White at 10–20% for controls on navy, and a scrim over imagery. No frosted-glass panels — translucency reduces text contrast.

**Imagery.** None supplied and none invented. If photography is ever introduced, the palette sheet's temperament points cool and calm, with people-in-real-streets subjects rather than product shots.

---

## Iconography

**Set:** [Lucide](https://lucide.dev) outline icons, 24px box, 2px stroke, round caps — the closest CDN-available match to the four glyphs specimened on the palette sheet (home, person, warning triangle, map pin), which are single-weight outline drawings with rounded joins.

**⚠️ Substitution flagged:** the sheet shows the icons as a raster image, not as files, so Lucide stands in for whatever set the original designer used. If Cue has its own icon files, drop them into `assets/icons/` and repoint the `Icon` component's `CDN` constant.

**Rules.**
- Always outline, never filled — except inside a status disc, where the glyph is white or navy on a solid fill.
- One size in product UI: 24px (20px only inside dense chips, 28px in the voice banner).
- Colour comes from `currentColor`, so icons inherit their context.
- An icon never appears alone as a signal. Every icon-only control carries a `label`; every status icon is paired with a word.
- No emoji and no unicode symbols as icons, ever.
- Loaded from `https://unpkg.com/lucide-static@0.428.0/icons/<name>.svg` via CSS mask so a single URL can be tinted any token colour.

---

## Using this system

```html
<link rel="stylesheet" href="styles.css">
```

Then compose with the components under `components/`, or copy `ui_kits/cue-app/` as a starting point. Reference colour, type and spacing through the semantic tokens (`--surface-card`, `--text-heading`, `--action-primary-bg`, `--tap-min`) rather than raw hex, so a theme change lands everywhere at once.
