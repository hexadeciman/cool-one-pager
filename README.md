# Everything Moves

[Live demo](https://hexadeciman.github.io/cool-one-pager/)

Move your pointer or slide a finger over the letters to magnify them. Open the gear in the bottom-right corner to change the type, colors, and motion. Turn on **Dragging** to pull an edge and watch it spring back.

[![Four rings of moving type on warm paper, with enlarged letters under the circular pointer](preview.png)](https://hexadeciman.github.io/cool-one-pager/)

## Local development

Use Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

## Deployment

Every push to `main` runs the [Pages workflow](.github/workflows/pages.yml). It builds the site with relative asset paths and publishes `dist/` to GitHub Pages. You can also run the workflow manually from the Actions tab.
