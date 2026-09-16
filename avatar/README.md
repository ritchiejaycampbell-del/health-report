# Poolside Avatar Studio

A rigged, animated 3D avatar modelled on the person in the uploaded clip (blonde high
ponytail, tan skin, black string bikini, bracelet on the left wrist, infinity-pool setting),
with swappable clothing, a gesture library, facial expressions, speech lip-sync, a
scripting API and GLB export. Everything is generated procedurally in the browser with
Three.js; there are no binary assets to download.

**Open it:** serve the repository over HTTP and browse to `avatar/index.html`
(GitHub Pages works as-is). Browsers block ES modules on `file://`, so for local use run
`npx serve .` (or `python3 -m http.server`) from the repository root and open
`http://localhost:8000/avatar/`.

## What you can do

| Area | Controls |
| --- | --- |
| **Gestures** | 20 gestures: wave, thumbs up, point, peace, clap, hands on hips, arms crossed, cup water, shrug, nod, shake head, bow, cheer, dance (loop), walk in place (loop), jump, salute, blow a kiss, thinking, stretch. Blend time slider, keyboard `1`–`9` `0`, `Esc` returns to idle. |
| **Expressions** | neutral, smile, grin, smirk, surprised, wink, sad, angry, kiss, thinking. Eyes and head follow the cursor or the camera. |
| **Outfit** | Tops (bikini, sports bra, crop, tank, t-shirt, long sleeve, hoodie), bottoms (bikini, shorts, skirt, jeans, leggings), one-pieces (swimsuit, sundress), footwear (barefoot, sandals, sneakers, boots), accessories (bracelet, navel ring, sunglasses, cap, necklace, hoop earrings), hair (high ponytail, long & loose, bun, bob). Every slot has a colour picker. |
| **Body** | Height, build, bust, waist, hips sliders; skin tone swatches, eye and lip colour. Clothes rebuild to fit. |
| **Scene** | Studio or the clip's infinity pool (optionally standing in the water), six camera presets, auto-orbit, exposure and sun angle. |
| **Actions** | Type text and she says it with lip-sync (browser speech synthesis). Chain gestures into a sequence with pauses and looping. Autopilot performs a random gesture every N seconds. |
| **Export** | `.glb` with the skeleton, skinned meshes and all gesture clips (imports into Blender, Unity, Unreal, three.js). PNG screenshot. JSON presets (save, load, copy). |

## Scripting API

Everything the panel does is also available from the browser console or your own code as
`window.avatar`:

```js
avatar.play('wave')                       // returns a Promise that resolves when the gesture ends
avatar.play('dance'); avatar.stop()       // looping gestures run until stopped
avatar.say('Hey, welcome to the pool!')   // speech + lip-sync, resolves when finished
avatar.setExpression('grin')
avatar.setOutfit({ top: 'hoodie', bottom: 'jeans', shoes: 'sneakers', colors: { top: '#c8102e' } })
avatar.setOutfit({ onePiece: 'dress', colors: { onePiece: '#2ec4b6' } })
avatar.toggleAccessory('sunglasses')      // toggles; pass true/false to force
avatar.setHair('down', '#5a3a1e')
avatar.setBody({ height: 1.05, build: 1.1, bust: 1.2, skin: '#8d5a3b' })
avatar.setScene('pool'); avatar.camera('portrait'); avatar.lookAt('camera')
await avatar.sequence([{ gesture: 'wave' }, { gesture: 'thumbsUp', pause: 1 }], /* loop */ false)
const blob = await avatar.exportGLB()     // Blob of the rigged model (model/gltf-binary)
avatar.screenshot()                       // data: URL of the current frame
avatar.getPreset(); avatar.applyPreset(json)
avatar.list.gestures                      // ids, labels, durations; also .outfits, .expressions, .hair
avatar.three                              // { THREE, avatar, stage } for anything lower level
```

## How it is built

```
avatar/
├── index.html      page, styles, control panel
└── js/
    ├── rig.js      skeleton (Mixamo-style bone names) and hand shapes
    ├── geo.js      revolved surfaces, tubes, skin-weight helpers
    ├── body.js     torso, limbs, head, face rig, hair styles
    ├── clothing.js garment catalogue built on the same body surfaces
    ├── gestures.js gesture DSL → AnimationClips, expression presets
    ├── scene.js    renderer, lights, studio and pool environments
    ├── avatar.js   Avatar class: mixer, blending, look-at, ponytail physics, speech
    └── app.js      UI wiring and the window.avatar API
```

* The skeleton has 45 bones (spine, head, arms, two-segment fingers, legs, a three-bone
  ponytail). Bone names follow the Mixamo convention (`Hips`, `Spine`, `Spine1`, `Spine2`,
  `Neck`, `Head`, `LeftArm`, `LeftForeArm`, `LeftHand`, `LeftHandIndex1`…, `LeftUpLeg`,
  `LeftLeg`, `LeftFoot`, `LeftToeBase`). The rest pose is arms-down with world-aligned bone
  axes, so a retargeting tool may need a rest-pose adjustment.
* The torso is one smooth-skinned surface (weights blend across the spine bones); limbs are
  rigid segments with spherical joints, which keeps bends clean without pinching.
* Clothes are generated from the same surface functions as the body with a small offset, so
  they fit any body-slider setting.
* The ponytail is a small Verlet chain, so it swings with head motion.

### Adding a gesture

Gestures are keyframes of joint angles in degrees (`[x, y, z]`), see `js/gestures.js`.
Each key is a full-body snapshot on top of `BASE_POSE`; unspecified bones return to base.

```js
highFive: { label: 'High five', duration: 1.8, face: 'grin', keys: [
  { t: 0, pose: {} },
  { t: 0.5, pose: { RightArm: [-70, 0, -60], RightForeArm: [-40, 0, 0], RightHand: [0, -90, 0] }, hands: { Right: 'open' } },
  { t: 1.2, pose: { RightArm: [-70, 0, -60], RightForeArm: [-40, 0, 0], RightHand: [0, -90, 0] }, hands: { Right: 'open' } },
  { t: 1.8, pose: {} },
] },
```

Conventions: raising an arm sideways is `+z` on the left and `-z` on the right; `-x` moves
an arm forward or bends an elbow; `+x` on `Head` nods down; `+x` on a `Leg` bends the knee.
Hand shapes (`relaxed`, `open`, `fist`, `thumbsUp`, `point`, `peace`, `ok`, `cup`, `rock`,
`wave`, `grip`, `pinch`) live in `js/rig.js`.

### Adding a garment

Add an id to `CATALOG` and a `case` in `buildOutfit` (`js/clothing.js`). `band(T, off, y0, y1)`
wraps the torso between two heights, `sheet(...)` cuts a panel from it, `sleeves()` and
`legs()` cover limbs, and `strap()` runs a strand over the shoulder.

## Limitations and next steps

* This is a **stylised, procedurally built likeness**, not a photogrammetric reconstruction.
  A single-view, ten-second AI-generated clip does not contain enough information for a
  photoreal scan, and that class of tool (SMPL-X / ECON / PIFuHD style body fitting) needs a
  GPU pipeline. If you want a photoreal head or body, the exported `.glb` gives you a rigged
  base to replace piece by piece, or you can generate a photoreal avatar from a still frame
  with a service such as Ready Player Me or Meshcapade and drive it with the same gesture
  clips (the bone naming was chosen to make that retargeting straightforward).
* Speech uses the browser's built-in voices, so the voice differs per device and needs a user
  gesture (a click) before it will play in most browsers.
* Downloads (`.glb`, PNG, JSON) are blocked inside some sandboxed embeds; open the page
  directly to use them.
* Three.js is loaded from jsDelivr, so the page needs internet access the first time.
