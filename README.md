# Geode Heart

A crystal heart beats over a salt desert, 77,719 crystals in all. A 38.5-second film made entirely of code: raw WebGPU for the picture, plain JavaScript for the score. No models, images or samples.

<img src="media/preview.webp" width="360" alt="Moments from Geode Heart">

**[Watch or download the film](https://github.com/pradeepxkapoor/geode-heart/releases/tag/v1.0)** (1080x1920, 60 fps, with sound)

## Make it yourself

You need Node, Google Chrome, a GPU with WebGPU, and ffmpeg. Set `FFMPEG` to its path, or run `pip install imageio-ffmpeg`.

```sh
npm install
npm run score     # synthesise the soundtrack
npm run preview   # quick 540x960 version
npm run film      # full 1080x1920, 60 fps
```

The full film took about 41 minutes on a Radeon RX 9070 XT.

## What is here

| Path | What it is |
|---|---|
| [`PROMPT.md`](PROMPT.md) | The full brief: idea, palette, world, events and the shared style |
| [`poster.png`](poster.png) | The prompt and style on one 1:2 image, built by `npm run poster` |
| `src/` | The film: scene, shaders, timeline and score |
| `rig/` | Steps the page frame by frame and encodes the video |

## Credit

The living-surface look was inspired by [a three.js piece credited to Ash Warren](https://x.com/threejs/status/2134583681700462703). The scene, story, code and sound here are original.

## License

[MIT](LICENSE)
