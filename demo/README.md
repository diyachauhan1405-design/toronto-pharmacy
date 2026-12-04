# Walkthrough video

`renew-toronto-pharmacy-walkthrough.mp4` — 1920×1080, 2:43, silent, captioned. Recorded from the production build in demo (mock) mode with dummy patient data.

Re-record after content changes (e.g. once the logo and confirmed questionnaires are in):

```bash
npm run build
mkdir -p /tmp/rtp-video && cd /tmp/rtp-video && npm init -y && npm i playwright ffmpeg-static && npx playwright install chromium-headless-shell ffmpeg
node <repo>/demo/record-walkthrough.mjs <repo>/out ./raw
```
Then concatenate `raw/raw-desktop`, `raw/raw-mobile` and `raw/raw-end` with ffmpeg (desktop scaled to 1080p, mobile centred on a #0a2321 background).
