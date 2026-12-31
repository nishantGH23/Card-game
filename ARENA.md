# Arena visuals

**Arena** is the default during solo and multiplayer squad selection. Choose **Cards** for the classic view.
Each player chooses their own view. Arena and Cards share the same room, combat rules,
loadouts, and server playback schedule. The host starts the match when both teams are ready.
The multiplayer Arena route is /battle-page/arena. The solo bot runs locally on /solo/arena.
The fixed two-on-two demo remains at /arena-prototype.

The web app reads prisma/backup-db.json. The optional arena objects also have nullable
JSONB columns in prisma/schema.prisma. Deploy the migration using your normal Prisma
workflow before using an updated Prisma client against PostgreSQL. The migration adds
empty columns and does not import the JSON roster. The Android export bundles a snapshot.

## Character

Example from the local roster

    "arena": {
      "modelImage": "/arena-prototype/6.webp",
      "modalImage": "/images/characters/naruto.jpeg",
      "facing": "left",
      "label": "Naruto",
      "color": "#ffad32",
      "idleSeconds": 2.7,
      "lean": 0.4
    }

Use a transparent, tightly cropped full-body image with the feet at its bottom edge.
Facing describes the original artwork. The renderer mirrors it when necessary.
Modal images also serve as the fallback when a model is absent. Without either,
the renderer uses the existing character image. Lean is in degrees. Use paths
relative to public, beginning with a slash, for assets that should work offline.

## Fighter Studio

Open **!** on a roster entry to visit `/solo/studio?id=1` or `/battle-preparation/studio?id=1`.
Drag to pan, zoom to inspect the artwork, and use the mirror button to change facing.
The camera and stage are preview controls. The device remembers the move order,
outfit and aura for each fighter. Confirm the team to send the edited squad into battle.

Each original outfit comes from `arena.modelImage`. To offer more outfits, add an
optional `designs` array inside that same character's `arena` object. For example

    "designs": [
      { "id": "winter", "name": "Winter", "modelImage": "/outfits/winter.webp", "facing": "left" }
    ]

Use a unique, stable ID within the fighter and include the artwork under public.
The stage and Arena both resolve the selected ID against the current roster.
All listed designs are selectable. Ownership checks would belong on the server
when player accounts are introduced.

## Move

Keep the original animation field for engine events and card effects.
Only provide arena when a separate presentation is needed. For example

    "arena": { "animation": "violet_nova" }

The fire_arrow renderer uses one right-facing full-body draw pose in arena.poses.
Serious Punch (serious_punch) uses a right-facing crouched windup followed by
a horizontal lunge with the knuckles at the right edge of the second sprite.
Bajrang Gun (giant_punch) takes a right-facing airborne pose followed by a
downward fist with the wrist centered at the top and knuckles at the bottom.
Demon Kick (demon_kick) takes two right-facing poses in order, the crouch and
the extended kick. The heel anchors the second pose to the target at impact.
Arctic Execution (ice_fan) takes one right-facing pose with the raised open fan.
The hit event's shattersIce flag controls the extra crystal burst.
Zoltraak (zoltraak) uses one horizontal staff pose. Judradjim (judradjim)
uses one raised staff pose and follows each confirmed hit in the battle log.
Compass Needle (compass_needle) takes one right-facing stance. Annihilation Type
(annihilation_type) takes the same stance followed by the horizontal punch pose.
The spiral_sphere renderer needs four paths in arena.poses in charge, sprint, impact,
and recovery order. The bundled pose set depicts Naruto. For a new fighter provide
matching poses. Field animations infinite_void and malevolent_shrine use the existing
field events for timing and can set arena.background to a stage image. Custom
animation names need a renderer in the arena. Unconfigured moves use the existing
hit effects. Never put damage, duration, cooldowns or accuracy inside arena.

Run the focused tests with node --import tsx --test tests/arena.test.mjs tests/solo.test.mjs.
