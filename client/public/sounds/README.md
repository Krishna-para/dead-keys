# Optional sound files

The game synthesises every sound, so this folder can stay empty.
To use real recordings, copy audio files here (mp3, ogg or wav) and list them in `manifest.json`:

```json
{
  "shot_smg": "smg-shot.mp3",
  "casing": "shell-drop.ogg",
  "kill": "zombie-splat.mp3",
  "ambience_horror": "graveyard-loop.ogg"
}
```

Names: shot_smg, shot_shuriken, shot_kunai, casing, hit, kill, brute_kill, jam, hurt, growl,
level_clear, ambience_tactical, ambience_horror. Anything not listed keeps its synthesised sound.

Use files you are allowed to share, for example CC0 sounds from freesound.org, kenney.nl or pixabay.com.
