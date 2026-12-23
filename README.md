# Everything Moves

[Live demo](https://hexadeciman.github.io/cool-one-pager/)

An interactive typography experiment built with React, Canvas, and Vite. Drag an edge to bend the moving text, then release it to watch it spring back.

## Local development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

## Deployment

Every push to `main` runs the [Pages workflow](.github/workflows/pages.yml). It builds the site with relative asset paths and publishes `dist/` to GitHub Pages. You can also run the workflow manually from the Actions tab.
