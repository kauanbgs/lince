# Lince interface direction

## Intent

A collection of game sleeves, organized like a personal shelf. Borrow the calm spacing and warm indicator lights of home audio equipment rather than the visual language of analytics dashboards. Artwork is the expressive element; navigation and controls stay quiet.

## Tokens

| Role                   | Value     |
| ---------------------- | --------- |
| Canvas / ink           | `#111521` |
| Raised surface         | `#1B2131` |
| Structural rule        | `#31384B` |
| Primary text           | `#F4F1EB` |
| Secondary text         | `#A2ABC0` |
| Control accent / amber | `#E9B27A` |

Nunito Sans carries headings, controls, descriptions and metadata, with lighter 500–600 weights for navigation and card titles. One variable Latin font is bundled locally. Type starts at 12px for secondary metadata, 14px for controls, 16px for body text; headings range from 24px to 56px. Avoid tracked uppercase labels and decorative monospace.

## Layout considered

Storefront composition:

```text
navigation | wide artwork + large title
           | console tiles + genre tiles + game tiles
```

This repeats boxed objects at every level and makes discovery controls compete with the covers. Rejected.

Collection composition, selected:

```text
navigation | search                              Add game
           | page title / useful description
           | featured artwork and game title | collection shelf
           | recently added / selected games in unframed rows
```

Discovery uses compact console tabs and two real filter controls above the cover grid, not a second grid of generic icons. Downloads follow Home: the game arriving is large, its grey artwork taking its colours as far as the progress bar below it; what waits for the player and what stopped are unframed rows; what is already in the library sits on a shelf. No counters or filters. Achievements are built the same way: the game being played is large, with its real badges and the easiest one left; the others in progress are rows; complete and untouched games sit on shelves. The library does not repeat Home's large game: it opens with the three games played last, side by side in wide artwork, then every box in its real shape on its console's shelf; consoles are a line of tabs, filters are plain words and the two selects have no frame. Sources open with what they add up to in a sentence, then unframed rows with the covers of what came from each. Settings have no frame and no second sidebar: sections in a line of tabs, the open one named large, each group's name on the left of its choices, and a choice about looks shows its result in a small picture. Game detail uses a cover inset against a wide artwork, with title and actions aligned to the cover. All main content is left aligned. Supporting settings and emulator pages share the same page-header and form rhythm.

## Review against the brief

The previous acid-green indicator, slogan labels, tiny typography, fictitious avatar, repeated rounded tiles and arrow-suffixed text links were generic and distracted from the library. Remove them. Spend the visual emphasis on the game art and the larger title treatment. Amber is reserved for active controls and focused actions, without glow effects.

## Interaction

Hover changes contrast or shows a relevant action; cards do not float or jump. Use a short opacity transition only where state changes. Pages, covers, windows, menus and notices enter with a fade of at most 250ms and an offset of a few pixels, and windows, menus and notices also fade out; the sidebar highlight slides to the new page. These live in `src/motion.css` and `src/utils/motion.ts`, stop with the animations setting, and never leave an element hidden while a game runs. Keep keyboard focus visible and respect reduced motion. Labels and copy describe the operation, including empty and unavailable states. Density, theme and animation preferences continue to work.

## The lynx

One element is allowed to move on its own: the lynx that lives in the desktop app (`src/features/companion`). It is the logo's head, with the eyes drawn apart so they can look, blink, smile and sleep, and it follows the character rules in the video direction: no mouth or legs, weight in every jump, never mirrored.

- It lives in its bed, in the bottom bar, and never leaves it: nothing of the page is ever covered or chased. It is away while a game runs or Big Picture is open.
- It greets once per visit, comments on what happens (a game closing, arriving, becoming a favorite) and brings up a subject at most every 12 minutes, only while someone is using the app and no window is open. "Keep quiet" in its menu leaves only the clicks. On a click it talks about the game on screen when there is one.
- Its clicks follow no fixed order: what is only true now comes first, and the rest is drawn from everything it knows, leaving out the kinds and the games it spoke of last (`choose` in `diary.ts`).
- It asks, with answers to press (`chat.ts`), and keeps them in the diary (`diary.ts`, in this computer). An answer is the only opinion it repeats, and changes what it does: a game that was finished, dropped or disliked is not suggested again.
- Its words are short and dry, and end in something to do when there is something to do (`voice.ts`). It never begs, scolds or counts absences as a fault.
- Its balloon (`Words.tsx`) is its own, not the app's: paper, ink and one strong colour taken from its fur, the same on both themes. The words arrive one by one as it nods, the game's name stands out and its cover leans on the balloon.
- It only states what was recorded (`memory.ts`, from `play_sessions`). It never guesses, and nothing leaves the computer.
- Settings show or hide it. With animations off it starts nothing by itself and still answers.
- Its fur and its clothes (`LynxArt.tsx`) combine freely and are saved with the settings. New ones are flat shapes in the logo's own coordinates, leave the eyes free to act, and hide hats while it sleeps or wears headphones.
- On its own, and whatever the player is doing, it takes up a pastime that suits the hour: it has coffee in the morning and leaves the drum alone at night. It has no arms, so the things play around it. There is no sound.
