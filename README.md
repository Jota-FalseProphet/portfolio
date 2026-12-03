# portfolio

Personal portfolio — [yostesis.online](https://yostesis.online).

A small static site: no build step, no framework. Plain HTML, CSS and JS,
plus a WebGL scene for the chrome figures.

## Features

- **Day / night themes** with a radial wipe transition between them.
- **i18n** in Spanish, English and Catalan.
- **WebGL background** (Three.js): chrome figures floating between glass
  skyscrapers that move with the bass of the music. Falls back to the plain sky
  when WebGL isn't available.
- **Background music** at low volume, through the official YouTube player. If the browser blocks autoplay, it starts
  with the first click; pausing it is remembered.
- Animated clouds, scroll reveals and counters. Honors `prefers-reduced-motion`.

## Stack

`HTML` · `CSS` · `JavaScript` · `Three.js`

## Structure

```
public/
  index.html      markup
  style.css        styles + themes
  app.js           i18n, theme, music, reveals, counters
  scene.js         WebGL buildings and chrome figures
  i18n.js          translations
  bass.js          bass of each song over time (made with tools/bass.py)
  vendor/          three.module.js (self-hosted)
docker-compose.yml  nginx:alpine serving public/
nginx.conf
```

## Run locally

```bash
docker compose up -d   # serves public/ on port 80
```

Or just open `public/index.html` in a browser.

## Music

Soundboy and Evergreen by [Accelio](https://accelio.bandcamp.com/), with permission.

## Deploy

Served by nginx (Docker) behind a Cloudflare tunnel.
