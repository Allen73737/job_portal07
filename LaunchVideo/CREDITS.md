# Joblerix launch film

60 seconds, 1920 x 1080, 60 frames per second, with captions in `joblerix-launch.srt`.

## Put this line wherever the film is posted

> Music: "Eternal Hope" by Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0. http://creativecommons.org/licenses/by/4.0/ Edited for length.

## Everything else

- Narration: computer-generated voice, made with Kokoro (Apache 2.0).
- Sound effects, logo and animation: made for this film.
- Typeface: Barlow (SIL Open Font License).
- The people, companies, jobs and scores on screen are made-up samples. The screens are rebuilt from the app's own design.

## Changing the film

Run these from `source/`, which is kept with the project but not in this repository. They need Python with Playwright, NumPy, SciPy and imageio-ffmpeg.

1. Words and delivery: `script.py`, then `tts.py` (needs the Kokoro model), `words.py` and `cues.py`.
2. Sound: `mix.py`, then `balance.py`.
3. Picture: edit `film.js`, create a folder called `seg2`, then run `render.py`.
4. Export: `finish.py`, then `master.py`, which writes `master.mp4`.
