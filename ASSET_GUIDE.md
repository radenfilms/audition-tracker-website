# Audition Tracker homepage asset guide

Temporary AI stills are in place so the cinematic homepage can be reviewed. Replace them with real working-actor photography when it is available. Do not hotlink third-party image URLs.

## How to swap an asset

1. Export an optimised WebP (and keep the high-resolution original outside the served site if it is large).
2. Replace the file in `assets/cinematic/` using the same filename, or update the path in `assets/homepage-assets.js`.
3. Keep the `alt` text accurate.
4. Adjust `focal` if the subject sits in a different part of the frame. Values are CSS `object-position`.
5. Hard-refresh the homepage.

Product screenshots live in `assets/Screenshots/`. Use authentic captures only. Do not invent interfaces.

The founder portrait is a real photograph of Marko Raden from Raden Films. Do not replace it with a generated person.

## Master photographic direction

Authentic independent-film still. Working actors, not models. Natural skin texture. Cinematic composition. Believable settings. Restrained colour grading. Subtle film grain. Realistic anatomy. Leave text-safe negative space. No advertising clichés, artificial glamour, logos or generated lettering. Darker, cooler light in the early chapters; warmer gold later, with turquoise and Folly used sparingly.

Recommended sizes:

- Desktop hero and full-width chapters: 2560 × 1440 (16:9)
- Mobile hero and closing: 1080 × 1920 (9:16)
- Founder portrait: 1600 × 2000 (4:5)
- Story posters: 1080 × 1920
- Product screenshots: original resolution

Current generated stills are 1280 × 720 or 720 × 1280. They are review placeholders.

## Checklist

| File | Purpose | Ratio | Subject and composition | Lighting and tone | Mobile crop |
| --- | --- | --- | --- | --- | --- |
| `hero-audition-waiting-room.webp` | Living wall hero | 16:9 | Night audition waiting room: closed door and lamp on the left, open dark centre, actors small at the right window. | Cool charcoal, restrained warm lamp | Use `hero-audition-waiting-room-mobile.webp` |
| `hero-actor-stage.webp` | Earlier hero still | 16:9 | Actor from behind on a dark empty stage, gold spotlight, auditorium barely visible. Dark text-safe area on the left. | Cool auditorium, warm practical spot | Use `hero-actor-stage-mobile.webp` |
| `actor-rehearsing.webp` | Work 1 | 16:9 | Actor alone in a lived-in London flat, holding sides, window light. Text space on the right. | Cool natural daylight | Subject left, crop the empty wall |
| `actress-self-tape.webp` | Work 2 | 16:9 | Actress at a home self-tape setup, phone on a stand, simple backdrop. Text space left. | Moody blue night | Keep face and phone |
| `actor-audition-waiting.webp` | Work 3 | 16:9 | Actor seated outside an audition room, holding sides. Text space right. | Muted grey-blue daylight | Keep face and sides |
| `actress-waiting-for-outcome.webp` | Work 4 | 16:9 | Close actress checking a phone by a rain window. Text space left. | Cool evening interior | Keep face and window |
| `actor-quiet-determination.webp` | Work 5 | 16:9 | Actor walking to an audition, script under arm. Text space left. | Overcast city, slight warmth | Keep the walk and script |
| `clarity-actor-preparing.webp` | Clarity | 16:9 | Actor preparing a script at a sunlit table. Space for UI on the right. | Warm natural light | Keep actor and table |
| `patterns-actress-discovery.webp` | Patterns | 16:9 | Actress looking at her phone with recognition. Space for UI on the left. | Warm window light | Keep face and phone |
| `confidence-actor-walking.webp` | Confidence | 16:9 | Actor moving through a city in golden morning light. Text space left. | Warm gold | Keep the figure |
| `financials-actor-business.webp` | Ownership | 16:9 | Actor at home with notebook, receipts, laptop, coffee. Text space right. | Golden late light | Keep the desk scene |
| `founder-marko.webp` | Founder | 4:5 | Authentic portrait of Marko Raden. | Warm practical interior | Keep the face |
| `closing-actor-golden-light.webp` | Close | 16:9 | Silhouette through a backstage doorway into gold light. Text-safe dark left. | Warm finale | Use mobile file |
| `stories/*.webp` | Story posters | 9:16 | Illustrated short-film posters, alternating men and women, no lettering. Title is overlaid in HTML. | Cool with a little gold | Full poster |
| `stories/the-professional.mp3` | The Professional | audio | Narration for The Professional story. Plays when that story image is clicked. | — | Keep the spoken story |

## Generation prompts

Append the master direction to each prompt.

- **Hero:** Wide shot of a single actor on a dark empty theatre stage, back to camera, golden spotlight, shadowed auditorium. Leave a dark text-safe area.
- **Rehearsal:** Working actor alone in a lived-in London apartment, holding script pages, natural window light, intimate observational composition.
- **Self-tape:** Actress recording a late-night self-tape with smartphone and simple backdrop; moody blue light, authentic home studio.
- **Waiting room:** Actor seated outside an audition room, holding sides, restrained expression, muted grey-blue daylight and empty space.
- **Outcome:** Close-up of actress quietly checking her phone beside a rain-streaked window, subtle reflections, understated uncertainty.
- **Determination:** Actor walking towards an audition, script tucked under arm, quiet resolve, natural city environment.
- **Clarity:** Actor calmly preparing a script at a tidy table in a sunlit apartment; relaxed posture and warm natural light.
- **Patterns:** Actress looking at her phone with a subtle moment of recognition; warm window light, space for an actual interface overlay.
- **Confidence:** Actor moving confidently through a city street in warm golden morning light, natural expression and forward momentum.
- **Financials:** Freelance actor at home reviewing a notebook and laptop, coffee and receipts, composed and professional; golden accents.
- **Closing:** Actor silhouette walking through a backstage doorway toward warm golden light; cinematic wide shot with text-safe area.
- **Founder:** Use Marko’s real photo. Do not generate a founder.

## Still needed

- Real photography to replace the AI stills
- A cleaner Connect dashboard capture without the how-to tour chrome, if you want a production laptop shot. The homepage currently uses a real Requests screen from the public Connect tour, plus a real actor-app screenshot.
- Published story films, if the gallery should play video. Previews are labelled until then.
- Optional higher-resolution exports of the current stills
