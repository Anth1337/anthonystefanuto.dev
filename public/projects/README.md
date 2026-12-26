# Project screenshots

Place app screenshots, charts, or model output images here. Use a stable name such as `sunpay.webp`.

In the matching project record in `src/content.ts`, add:

```ts
images: [
  { src: '/projects/sunpay.webp', width: 1600, height: 1000, alt: 'Describe the actual interface shown' },
],
```

`width` and `height` are the file's real pixel size. Cards are 16:10, so 1600x1000 fits exactly. Other landscape images fill the card and are cropped from the bottom or sides; set `focus` (a CSS `object-position`, such as `'70% 0'`) to choose what stays visible. Portrait and very wide images are shown whole on a dark mat. The project dialog always shows the whole image.

Use `caption` when a visitor needs to know something, such as `Illustration` or `Sample data`. Keep `summary` to one concise sentence; use `description` and optional `highlights` for detail views.

Projects can also use `video: { src: '/projects/demo.mp4', label: 'Describe the demo', width: 1280, height: 540 }`. Videos loop silently with playback controls; autoplay is disabled when reduced motion is preferred.

`thumos14-demo.mp4` is the complete highlight reel from [Thumos14ActionTransformer](https://github.com/Anth1337/Thumos14ActionTransformer/blob/main/demo/outputs/highlight_reel.mp4), converted from MPEG-4 Part 2 to browser-compatible H.264 at its original 1280×540 resolution. Encoding uses `libx264 -preset medium -crf 27 -pix_fmt yuv420p -movflags +faststart -an`.
