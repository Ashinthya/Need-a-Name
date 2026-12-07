# Veo prompts — cinematic clips

Generate each clip in **16:9, 1080p, 8 seconds**. Save it to `public/videos/` with the file name shown,
and the site will pick it up.

## Rules that keep the clips consistent

- Paste the **same descriptions** for the owl, letter and castle every time (they are already inside each prompt).
- Generate the **owl** and **castle** as still images first, pick the best ones, and use them as
  reference images ("ingredients" / image-to-video) for every clip they appear in.
- For clips that continue each other (01 → 02, 12), use the **last frame of the previous clip as the
  first frame** of the next, or use **Extend**.
- Ask for **sound effects only, no music**. The site plays one soft music track across every scene,
  so the music never jumps between clips.
- Leave out franchise names (Hogwarts, Harry Potter, Hedwig). Veo tends to refuse them; describing
  the scene works.
- "35mm / film grain" can make Veo draw a **film-strip border with orange timecodes**. Always add this
  negative prompt: `film strip border, film frame edges, timecode, sprocket holes, text, captions, watermark, logo, music, people, cartoon`
  (Clip 01 came out with that border; it was cropped off, and the uncropped original is in `assets-raw/`.)
- Veo is weak at writing letters, so any "E" on the seal may come out garbled. The site draws text on top instead.

---

## 01 v3 · `01-owl-approach.mp4` · opening: owl flies at the camera, camera turns and chases it (use this one)

Veo does best with one camera move per clip, so the idea is split in two 8-second clips that join:
**01 v3** = the owl flies toward the camera, passes just over it, and the camera swings around 180° and starts chasing it from behind.
**02 v3** = continues from 01's last frame: chase from behind, clouds open, the castle appears far away.

```
Cinematic night shot inside towering moonlit storm clouds. A large snowy owl with pure white feathers flies straight toward the camera out of the mist, wings fully spread, a cream parchment envelope sealed with dark red wax held in its talons. It grows larger as it approaches and sweeps just over the top of the lens. The instant it passes, the camera whips around 180 degrees in one smooth motion and begins following the owl from directly behind, so we now see its back, spread wings and tail feathers as it flies away from the camera deeper into the clouds. Clouds rush past the lens, moonlight rim-lights the wings, distant lightning glows inside the clouds. Epic fantasy film look, volumetric moonlight, deep blue and silver color grade, smooth drone-like camera motion.
Audio: wind building, a powerful whoosh of wings as the owl passes over the camera, then steady wingbeats and rushing wind. No music, no dialogue.
```

Negative prompt:
```
owl landing, owl stopping, cut, scene change, side profile, film strip border, film frame edges, timecode, sprocket holes, text, captions, watermark, logo, music, people, cartoon
```

## 02 v3 · `02-castle-reveal.mp4` · continues 01 v3 (start from its last frame, or use Extend)

```
Continuous rear-view chase shot at night. The camera follows directly behind and slightly above a large snowy owl at a fixed distance; we only see its back, spread white wings and tail feathers, with a cream parchment envelope hanging from its talons. The owl never turns around. It bursts out of the storm clouds into open moonlit sky, and far away in the distance, small on the horizon, a vast gothic castle of dark stone with many tall pointed towers and hundreds of tiny warm amber windows appears on a cliff above a black lake, surrounded by misty mountains under a full moon. The owl flies straight toward the distant castle as the camera follows, the castle slowly growing larger. Epic fantasy film look, volumetric moonlight, mist below, deep blue and silver color grade, smooth drone-like camera motion.
Audio: wind easing into calm night air, steady wingbeats, a single distant owl call echoing across the valley. No music, no dialogue.
```

Negative prompt:
```
owl facing camera, front view of owl, side profile, close-up of owl face, owl looking at camera, film strip border, film frame edges, timecode, sprocket holes, text, captions, watermark, logo, music, people, cartoon
```

## 01 v2 · `01-owl-flight.mp4` · rear-follow only, single shot (older idea)

Rear-follow shot: we only ever see the owl from behind, then the castle appears far away.

```
One continuous rear-view chase shot at night. The camera is locked directly behind and slightly above a large snowy owl, following it at a fixed distance, so we only see the owl's back, its spread white wings, and its tail feathers as it flies away from the camera into deep storm clouds. A cream parchment envelope sealed with dark red wax hangs from its talons below its body. The owl never turns around; its face is never shown. Thick moonlit clouds rush past the lens on both sides as the camera follows it forward. Halfway through, the owl and camera burst out of the clouds into open sky, and far away in the distance, small on the horizon, a vast gothic castle of dark stone with many tall pointed towers and hundreds of tiny warm amber windows appears on a cliff above a black lake, surrounded by misty mountains under a full moon. The owl keeps flying straight toward the distant castle as the camera follows from behind. Epic fantasy film look, volumetric moonlight, deep blue and silver color grade, smooth drone-like camera motion.
Audio: rushing wind, steady wingbeats, distant thunder fading into calm night air. No music, no dialogue.
```

Negative prompt:
```
owl facing camera, front view of owl, side profile, close-up of owl face, owl looking at camera, film strip border, film frame edges, timecode, sprocket holes, text, captions, watermark, logo, music, people, cartoon
```

## 01 · `01-owl-clouds.mp4` · opening (first version: owl seen from the side, not the intended shot)

```
Cinematic tracking shot at night. The camera flies directly behind a large snowy owl with pure white feathers, faint black flecks and amber eyes, as it glides through towering storm clouds. In its talons it carries a cream parchment envelope sealed with dark red wax. Moonlight rim-lights the edges of its wings, wisps of cloud stream past the lens, distant lightning flickers inside the clouds. The camera slowly drifts to the owl's side, revealing its focused eye. Shot on 35mm anamorphic, shallow depth of field, teal shadows and silver moonlight, subtle film grain, epic fantasy film look.
Audio: howling high-altitude wind, heavy wingbeats, distant rolling thunder. No music, no dialogue.
```

## 02 · `02-castle-reveal.mp4` · continues 01 (use 01's last frame as first frame)

```
Continuing aerial tracking shot behind a large snowy owl carrying a cream parchment envelope sealed with dark red wax. The owl dives out of the storm clouds and the clouds part to reveal a vast gothic castle of dark stone with many tall pointed towers and hundreds of warm amber windows, standing on a rocky cliff above a still black lake, surrounded by misty highland mountains under a starry sky. The camera follows the owl as it banks and glides toward a single glowing window high in the tallest tower. Sweeping crane-like motion, volumetric moonlight through mist, 35mm anamorphic, epic fantasy film look, subtle film grain.
Audio: wind easing, a single owl screech echoing across the valley, faint water lapping far below. No music, no dialogue.
```

## 03 · `03-letter-lands.mp4` · after the name is typed

```
Slow-motion close-up inside a cozy stone tower room at night. A snowy owl swoops toward the camera, its white wings filling the frame, and releases a cream parchment envelope sealed with dark red wax. The envelope tumbles through the air in slow motion, catching candlelight, and lands softly on an old wooden table beside a dripping candle and an open leather book. Dust motes float in warm amber light. The camera gently pushes in on the wax seal as it begins to glow faintly gold. Shallow depth of field, warm candlelit color grade, 35mm film, magical realism.
Audio: a soft rush of wings, paper fluttering, the gentle tap of the envelope landing, a candle flame crackling, a faint magical shimmer. No music, no dialogue.
```

## 04 · `04-platform-wall.mp4` · into the journey

```
First-person handheld shot running fast along a busy Victorian railway station platform with iron arches, toward a solid red brick pillar wall between two platforms. Just before impact, the bricks ripple like the surface of water and fold away in a spiral. The camera passes through into a wall of white steam, which clears to reveal a gleaming scarlet steam locomotive waiting at a misty platform, golden morning light streaming through the steam. 24mm lens, dynamic camera, cinematic color grade, subtle film grain, epic fantasy film look.
Audio: footsteps and a luggage trolley rattling, station crowd murmur, a whoosh as the wall ripples, then a loud steam whistle and hissing steam. No music, no dialogue.
```

## 05 · `05-train-window.mp4` · chapter transition

```
Interior of a wood-paneled vintage train compartment at golden hour. The camera is close to a rain-streaked window as green Scottish highlands, waterfalls and misty lochs roll past outside. The train curves and a vast gothic castle of dark stone with tall pointed towers and warm amber windows comes into view across a distant lake. Raindrops glow in the low sun, the window glass slowly fogs at the edges. Slow lateral camera drift, shallow depth of field, warm golden and soft green color grade, 35mm film, nostalgic and dreamy.
Audio: rhythmic clatter of train wheels on tracks, soft rain on the glass, a distant steam whistle. No music, no dialogue.
```

## 06 · `06-boats-lake.mp4` · before the memories

```
Low tracking shot gliding just above a perfectly still black lake at night. A line of small wooden rowboats, each with a glowing lantern on its bow, drifts slowly across the water with no one rowing. Ahead, a vast gothic castle of dark stone with tall pointed towers and hundreds of warm amber windows rises on a cliff, its reflection shimmering in the water and broken by gentle ripples. Thin mist on the lake surface, stars overhead. Slow, calm forward camera movement, deep blue night grade with warm lantern highlights, 35mm anamorphic, quiet and emotional.
Audio: gentle water lapping against wooden hulls, soft creak of oars resting, crickets, faint wind. No music, no dialogue.
```

## 07 · `07-great-hall.mp4` · entering the Great Hall

```
The camera faces enormous ancient wooden doors in a torch-lit stone corridor. The doors slowly creak open and warm golden light spills out. The camera pushes forward through the doorway into a grand medieval hall with four long empty wooden tables, as thousands of lit candles float in mid-air overhead beneath an enchanted ceiling that shows a real starry night sky with drifting clouds. The camera tilts up slowly toward the floating candles. Volumetric candlelight, warm amber color grade, 24mm wide lens, epic fantasy film look, subtle film grain.
Audio: heavy wooden doors groaning open, echoing footsteps on stone, a soft chorus of crackling candle flames, a gentle magical hum. No music, no dialogue.
```

## 08 · `08-yule-ball.mp4` · the dance memory

```
Slow-motion circular dolly shot inside a grand stone hall transformed into a winter ballroom. Silver-white ice sculptures, frosted walls, and soft snow falling gently indoors from the ceiling. Hundreds of floating candles glow among the snowflakes. In the center of an empty polished dance floor, a single soft spotlight lights a small circle where snowflakes swirl as if two invisible people were waltzing. The camera circles slowly around the spot. Cool silver and blue color grade with warm candle highlights, shallow depth of field, 50mm, romantic and dreamy.
Audio: soft wind chime tinkle of ice, a faint swish of snowflakes, a distant hush of an empty hall. No music, no dialogue.
```

## 09 · `09-mirror.mp4` · the wish

```
Slow push-in through a dark, dusty, abandoned stone classroom lit by a single shaft of moonlight. Old desks are stacked against the walls under white sheets. At the end of the room stands a tall ornate golden mirror on clawed feet, its frame carved with ancient script. As the camera approaches, the reflection in the mirror shimmers like water and instead of the room it shows a soft pink and gold sunrise over open hills, glowing light spilling out of the mirror onto the floor. Moody blue moonlight turning to warm gold, 35mm anamorphic, shallow depth of field, magical and hopeful.
Audio: slow footsteps on dusty stone, a soft magical shimmer, then gentle birdsong and wind coming from the mirror. No music, no dialogue.
```

## 10 · `10-pensieve.mp4` · into the memories

```
Top-down shot looking into a shallow ancient stone basin carved with runes, filled with swirling liquid silver light that moves like smoke and water at once, in a dark room. The camera slowly lowers toward the surface, then plunges into it. Inside, the camera falls through an endless space of glowing silver mist and floating droplets, each droplet reflecting a soft warm blurred glimpse of light, like distant memories. Ethereal silver-blue color grade, slow-motion, macro detail, dreamlike, epic fantasy film look.
Audio: a soft liquid swirl, a deep underwater whoosh on entry, then muffled, echoing, dreamy ambience. No music, no dialogue.
```

## 11 · `11-patronus.mp4` · the happiest memory

```
Night, a vast frozen lake surrounded by dark forest, almost total darkness with cold blue mist. Suddenly a brilliant burst of silver-white light erupts from the left of frame, and a glowing translucent silver stag made of pure light gallops across the ice toward the camera, leaving trails of shimmering light particles. The light pushes back the mist and illuminates the frozen lake and trees. The camera stays low on the ice as the creature leaps past. High contrast, silver bloom, cold blue grade turning bright, slow motion, epic fantasy film look.
Audio: deep silence, then a soft rising shimmer, hooves ringing on ice, a gentle whoosh of light passing. No music, no dialogue.
```

> Swap "silver stag" for any animal that means something to the two of you.

## 12 · `12-last-flight.mp4` · ending (mirrors 01–02)

```
Dawn. A snowy owl with pure white feathers sits on the stone windowsill of a tall gothic castle tower. It spreads its wings and takes off, flying away from the castle toward the horizon over a misty lake and highland mountains glowing in a soft pink and gold sunrise. The camera stays still on the windowsill as the owl grows smaller and smaller until it disappears into the light, leaving an empty, peaceful sky. Warm pastel color grade, gentle lens flare, 35mm anamorphic, calm and bittersweet, epic fantasy film look.
Audio: a soft flutter of wings taking off, morning birdsong, a gentle breeze, then quiet. No music, no dialogue.
```

---

## Not video

These stay interactive in the site (3D / animation), because she taps or uses them:
the name gate, the Sorting Hat quiz, the Marauder's Map, Chocolate Frog cards, and the final letter.
Characters (Hagrid, Dobby, Dumbledore, the Sorting Hat) appear there as illustrations rather than in Veo clips;
Veo tends to block well-known characters and actors' likenesses.
