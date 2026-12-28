# Lighting: read this before touching it

Everything here was measured on 28 Dec 2026 against the deployed commit `07ea88d`.
Line numbers are that commit. The probe scenes sit next to this file.

---

## Three traps, in the order they cost time

**1. `sky.ambient` already defaults to 0.40, so writing `sky.ambient 0.40` changes nothing.**

`Renderer.h:35` declares `float ambient = 0.40f;`. A scene with no `sky.ambient`
line and a scene with `sky.ambient 0.40` produce a byte-identical struct. If you
shoot both and get identical pixels, that is the correct answer, not a bug. Cost
this team an hour and one wrong defect report.

**2. An HDRI environment silently kills `sky.ambient`.**

```glsl
514:  ambient = base.rgb * max(shIrradiance, shAverage * 0.22) / PI * uEnvIntensity;
517:  ambient = base.rgb * mix(uGroundColor, uSkyColor, upness) * uSkyAmbient;
```

These are alternative branches. When the scene has an environment, 517 never
runs and the lighting comes from the image. Tuning `sky.ambient` in a scene with
an HDRI does nothing at all, and nothing warns you.

**3. The comment on `DirectionalLight::direction` is wrong. Trust the code.**

```
Renderer.h:15   // One sun. `direction` points from the world towards the light...
Renderer.cpp:1440   SetVec3("uLightDirection", Normalize(-light.direction));
Renderer.cpp:97     uniform vec3 uLightDirection;  // surface -> light
```

The file value is the direction the light **travels**. `0.35 -0.55 -0.75` means
downward and toward -Z. The renderer negates it to get surface-to-light. The
comment says the opposite of what the value means. Edit a scene from the comment
and you will mirror the sun and then wonder why the result is inverted.

---

## The lighting model, as it actually is

One sun, one-sided. There is no second light and no ambient occlusion of the sun.

```glsl
447:  float NdotL = max(dot(N, L), 0.0);          // one-sided, no abs, no back term
497:  vec3 direct = (diffuse + specular) * uLightColor * NdotL * shadow;
517:  ambient = base.rgb * mix(uGroundColor, uSkyColor, upness) * uSkyAmbient;
530:  ambient += base.rgb * uGroundColor * (uGroundBounce * seesGround);
582:  vec3 color = direct + ambient;
```

- `upness` mixes sky colour into surfaces that face up and ground colour into
  surfaces that face down. That is what makes the ambient a hemisphere and not a
  flat lift.
- `uGroundBounce` is `sky.ambient * 1.8` (`Renderer.cpp:1450`), so the same knob
  drives both.
- `sky.horizon` does **not** feed the ambient. It goes to `uFogColor` only
  (`Renderer.cpp:1444`). Raising the horizon colour to brighten a scene does
  nothing to the geometry.
- Geometry normals are two-sided: `408: if (!gl_FrontFacing) N = -N;`. A
  single-face shell lights as if it faced you when you are behind it. The
  **surface** is two-sided; the **sun** is not. Do not confuse the two.

---

## Measured numbers

### Ambient sensitivity (controlled pair, same geometry, same camera, only `sky.ambient` differs)

`probe-both40.nawah` vs `probe-both75.nawah`, two `b00-brick.glb`, camera
`0 6 -24`, fov 80.

| surface | 0.40 | 0.75 | delta |
|---|---|---|---|
| shaded wall, darkest cell | 89.8 / 84.7 / 85.3 | 105.3 / 95.3 / 93.5 | **+11.4** |
| shaded wall, centre cell | 114.7 / 111.2 / 114.0 | 125.9 / 118.9 / 119.9 | +8.6 |
| lit roof cell | — | — | **+2.2 / +2.7** |
| sky | — | — | **0.0** |

**The ratio is the point: +0.35 of ambient lifts a shaded wall ~11 levels and a
lit surface ~2.5.** Roughly 4.5x. The key pushes the side that needs pushing and
the tonemap absorbs it on the side that does not. On the street slice, +0.50
lifted shaded brick by +23.5 levels (~47 levels per unit).

Usable range: 0.75 is safe on the lit side. Above 0.90 the fascia and upper walls
climb past 115 and start to wash out.

### `light.direction` works — proof with two opposite directions

`probe-sunxpos.nawah` (`light.direction 1 0 0`) vs `probe-sunxneg.nawah`
(`light.direction -1 0 0`), both at `sky.ambient 0.75`.

| block | 1 0 0 | -1 0 0 | delta |
|---|---|---|---|
| right building, front face | 118.3 / 117.8 / 121.6 | 138.1 / 133.4 / 133.4 | **+19.6** |
| the face beside it | — | — | **-8.9** |
| the face beside that | — | — | **-7.4** |
| sky, every block | 143.9 / 164.8 / 189.7 | 143.9 / 164.8 / 189.7 | **0.0** |

One face brightens while its neighbour darkens. That is the signature of a moving
sun. A global exposure shift would move both the same way; the sky staying at
exactly 0.0 is the control, because the sky is not geometry.

Chain verified end to end: `SceneFile.cpp:140` recognises the key and reads a
Vec3, `Scene.cpp:9` copies the light, `main.cpp:2679` passes `scene.GetLight()`
to `DrawModels`, `Renderer.cpp:1440` negates and sets the uniform.

### `sky.fog`

`1 - exp(-distance * density)`. The default is `0.00016`. The slice runs
`0.0012`, which is 7.5x the default and still only 11% at 100 m and 21% at 200 m.
For visible haze at the end of a 200 m street: 0.004 gives 55%, 0.008 gives 80%.

---

## How to re-run any of this

```
/workspace/harness/run.sh "http://127.0.0.1:8099/nawah/min.html?scene=scenes/probe-both40.nawah" \
  --wait 8000 --shot /tmp/px.png
```

Then compare blocks with PIL. Change one line per scene and keep everything else
identical, or the comparison is worthless.

**Two lessons that cost more than the numbers did:**

- `b00-brick.glb` is a single-face shell. Cameras placed "behind" it end up
  inside the building and photograph an interior. Check the frame by eye before
  trusting a block mean from it.
- Before concluding anything about what a scene did, confirm which scene loaded.
  Twice in one day an apparent engine defect turned out to be a stale or wrong
  file being measured.

---

## Play mode overrides the camera, not the light

`play.js` and `play-patch-v59.mjs` (31,026 B, 653 lines) contain **no** reference to
light, sun, direction, ambient, sky or any scene override. Their engine calls are
node position/rotation/mode/name/count, vehicle drive, input move, quality, jump,
fire, walker xyz/grounded, texture and shadow bytes, and `_NawahSetCameraPosition`
plus `_NawahSetCameraTarget`.

**In play mode the camera is the patch's.** Any `camera.position` or
`camera.target` in the scene is overridden, and a probe that needs a specific
angle must run without the patch. The lighting is not affected: it comes from the
scene file exactly as written, patch or no patch.

So the patch imposes a third-person follow camera. That is correct for a game and
wrong for an inspection tool, and "the camera always looks along +Z" is the patch
doing its job, not an engine limitation. A true orbit needs the patch off, not a
new engine feature.

Measure from `min.html?scene=...`, which calls `_NawahPlayStart()` but loads no
patch: play physics and play lighting, your camera.

That distinction is what made a working `light.direction` look inert in a play-link
shoot: the camera was the thing being overridden, not the sun.
