# Lince video direction

This is the standard for every Lince video: launch films, release clips, social posts, store trailers and looping stings. It does not cover motion inside the app, which stays short and quiet as described in [DESIGN.md](DESIGN.md#interaction).

## Intent

The logo is a character. The lynx head blinks, looks, jumps, turns into things and meets others like it, and the story is told by what it does rather than by text on screen. Everything is flat shapes on a calm background, with soft, elastic movement.

The style comes from three reference recordings of another app's mascot films: a row of mascots in costume, a mascot whose planet becomes a giant version of itself, and a crowd that becomes a world map. We take their way of moving. Their mascot, scenes, colours and seasonal costumes are not ours to reuse: no kettlebells, and no holiday theme unless a video is about that holiday.

## Principles

1. **One character, one idea per shot.** The eye always knows where to look. Everything else is still, small or faded.
2. **Shapes become other shapes.** Change scene by morphing, zooming or filling the frame. Avoid cuts, and never use slides, wipes or template transitions.
3. **The eyes do the acting.** They change before the body moves, and tell the viewer how to feel about what just happened.
4. **Everything has weight.** Squash before a jump, stretch in the air, squash on landing, then settle.
5. **Small to huge.** Start on a detail, pull back, and let the scale be the surprise.
6. **Little text.** If the video needs a sentence to be understood, fix the scene first.

## The lynx

Use the path in `src/components/Brand.tsx` (`LYNX`, viewBox `-10.5 -52.5 880 880`). It has three subpaths, the head and two eye holes. To animate it, draw the head alone and put the eyes on top, in the background colour, as separate shapes:

| Part | Centre | Radius |
| --- | --- | --- |
| Left eye | 307.5, 460 | about 80 |
| Right eye | 628.5, 423 | about 78 |

The face is tilted: rotate eye shapes by about -6.6° so they follow the line between the two centres. Scale and squash from the bottom of the head (430, 767), so it stays on the ground.

| Expression | Eyes | Use |
| --- | --- | --- |
| Neutral | The logo's round holes | Rest, listening |
| Look | Both eyes shift the same way, up to 40 units | Before moving, or towards what matters next |
| Blink | Flatten to a thin line and reopen | Every 2 to 4 seconds at rest, and to hide a change |
| Happy | Arches, open at the bottom | After a success, and on the final pose |
| Wink | One arch, one line | Once per video at most |
| Surprise | 15% larger for a moment | Something appears or grows |

- No mouth, eyebrows, arms or legs. The ears may lag slightly behind the head.
- Rest is never frozen: a slow bob or a 2 to 3° sway, and blinks.
- Never mirror the head, and finish on the untouched logo proportions.
- When the lynx becomes an object, it keeps its eyes, so it is still the same character.

## Look

| Role | Value |
| --- | --- |
| Night background (default) | `#071621` |
| Lynx and text on night | `#F2EFE9` |
| Light background | `#F4F1EB` |
| Lynx and text on light | `#111521` |
| Aurora | `#25BF9A`, `#4FE3A0`, `#7DFFC4` |
| Warm accents | `#E9B27A`, `#EF5B6C` |

- Flat fills, no outlines, no 3D bevels and no hard shadows. A soft vertical gradient near the bottom edge is enough to suggest a floor.
- Keep the lynx one colour. Colour belongs to accents, objects and the crowd, and arrives as a payoff rather than from the first frame.
- One translucent material per video at most, such as a bubble or a glass screen.
- The aurora is the brand's signature. Keep it for the opening or the closing logo.
- All text uses Inter Tight, at weight 600 for titles and the name and 500 for the rest. Bricolage Grotesque and Nunito Sans read as childish in videos.
- Name consoles the way people say them, such as "from Nintendo to PC", not by abbreviations such as NES.

## Timing

Build at 60 fps. The durations were read frame by frame from the references, to within about 0.05s; the curves are ours.

| Movement | Duration | Curve |
| --- | --- | --- |
| Blink | 0.2s | ease-in-out |
| Change of expression | 0.15 to 0.2s | `cubic-bezier(0.2, 0.8, 0.2, 1)` |
| Squash before a jump or morph | 0.15 to 0.3s | ease-out |
| Morph into another shape | 0.4 to 0.5s, squash and settle included | spring, one overshoot |
| Part popping out (ears, a lid, an antenna) | 0.1 to 0.15s | spring, 10 to 15% overshoot |
| Jump across the frame | 0.6s | arc, slow at the top |
| Landing and settle | 0.2 to 0.3s | squash, then one small rebound |
| Pull back from a detail | 0.8 to 1s | `cubic-bezier(0.2, 0.7, 0.2, 1)` |
| Wave of colour through a crowd | 1.2 to 1.5s, from the centre out | steady |
| Crowd scattering into a new shape | 1 to 1.5s | each piece on its own delay |
| Small accents (hearts, sparks) | one every 0.05s, gone in about 1s | pop in, fade out |

Squash to about 115% width and 80% height, and stretch to about 90% by 112%. The area stays roughly the same. Hold a finished pose for at least 0.5s before the next action. Do not use linear movement on the character.

### How a morph works

1. The eyes narrow and the body squashes.
2. At the flattest frame, the outline changes. Details of the old shape shrink away first.
3. The new shape rises past its final height.
4. It settles, and its details pop in one by one.
5. The eyes open or smile.

Both outlines need matching points, or the shape tears halfway. When they are too different, pass through a simple rounded blob.

## Scenes to build from

**Row of characters.** Several lynxes side by side, each becoming something different: a cartridge, a controller, a handheld, a CRT television, a trophy. Each runs on its own clock, so there is always one moving and never all of them. Good for loops and for listing features.

**From the eye to the world.** Open inside the lynx's eye, pull back to the face, then to where it is, then to everything around it. Lines go out from it to other players. The world itself closes the scene by opening its eyes and becoming a lynx. Good for Party, friends and launches.

**The crowd.** A field of small faded lynxes, asleep. One is awake; colour spreads out from it. The crowd then scatters and gathers into a new shape, such as a shelf of games, a console or a phone, while the main lynx watches from the corner and reacts. Good for the library, the community and milestones.

**The bubble.** The lynx sits inside something fragile, looks at it, prepares, jumps and bursts it. The burst is a quick ring and a few coloured dots. Good for reveals.

When real app footage is needed, the lynx leads into it: it becomes the window, or the camera enters its eye. Show the current interface and keep it readable for at least 2 seconds.

## Structure and sound

| Length | Shape |
| --- | --- |
| 4 to 6s loop | One scene, with the last frame matching the first |
| 12 to 20s clip | Detail, reveal, turn, payoff, logo |
| 30 to 60s film | Two or three scenes linked by morphs, app footage, logo |

- Something must move and be understandable in the first second, without sound.
- End with the happy face, a blink back to neutral, then the logo and the name.
- Give each landing, pop and morph a short, soft, round sound placed on the contact frame. Music follows the wave and the reveal. Only use music and sounds we have the right to publish.
- Score with real or sampled instruments, such as piano, strings, marimba and celesta. Bare synthesiser tones and filtered noise sound cheap.
- Choose the tempo first and place the main actions on its beats. Leave a short breath before the biggest moment, and keep effects well under the music.
- Aim for about -14 LUFS, with peaks under -1 dB.

## Delivery

- Make 1920x1080 only. Make a vertical (1080x1920) or square (1080x1080) version when it is asked for, recomposed instead of cropped.
- 60 fps H.264, `yuv420p`, with a still that works as a thumbnail.
- In vertical videos keep the lynx and text out of the top 15% and the bottom 20%, where apps place their own controls.
- No flashes faster than three per second.
- On the site, looping videos are muted and replaced by a still under reduced motion.
- Projects and renders stay in `promo/`, which git ignores.

## Check before publishing

- [ ] The story works with the sound off and the text hidden
- [ ] Scenes change by morph or camera, not by template transitions
- [ ] The eyes react before or right after every main action
- [ ] Jumps and morphs have a squash before and a settle after
- [ ] Nothing at rest is frozen, and a crowd never moves in unison
- [ ] The final logo matches `public/lince.svg`
- [ ] Nothing comes from the references' own characters or scenes, and there is no holiday theme by accident
- [ ] Footage shows no private data, notifications or games we cannot show
