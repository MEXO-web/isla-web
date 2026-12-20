# Nawah free model catalogue

Static catalogue for the store screen. Nothing here is bundled into the app.

    manifest.json     the list the app fetches when the store opens
    models/*.glb      one file per model, downloaded only when a user adds it
    thumbs/*.png      1024x1024 transparent renders, one per model, same filename stem
    CREDITS.md        the credits screen text
    LICENSES.txt      per-file licence, source and hash

Publish this folder as-is at a stable path. Every path inside manifest.json is relative to
the manifest, so the folder works at any URL, including a subfolder such as /nawah-store/.
Set "base" in manifest.json to an absolute URL only if the app needs one.

Licences: 21 CC BY (4.0 and 3.0), 3 CC BY-SA, 0 CC0. Attribution lines are in the manifest
per model and in CREDITS.md. The three share_alike models are flagged so the store can say
so on the tile before a user adds one.
