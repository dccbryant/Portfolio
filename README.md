# David Bryant portfolio

A static site and a PDF, both built from one content file.

## What is here

- `index.html` is the whole site. Pages are routes: `#roblox`, `#ibm-quantum-system-two`, and so on.
- `content/projects.json` holds every project: order, titles, copy blocks, images, films, results.
- `content/overrides.json` holds copy edits made on the site. It starts empty.
- `assets/` holds the stylesheet, the script, the Geist typeface (SIL Open Font License) and the images.
- `pdf/David-Bryant-Portfolio.pdf` is the standalone PDF. `print.html` is its source.

## Editing copy on the site

1. Press **Edit copy** in the footer (or open `#edit`).
2. Click any outlined text and change it.
3. Press **Save**.

Save always stores the edits in the browser. It also commits them to `content/overrides.json` in this repository if you press **GitHub** in the edit bar once and store a fine-grained token (Contents: read and write, this repository only). **Export** shows the edits as text to copy.

The edit link shows only inside Claude. Set `"edit_link": true` in `content/projects.json` to show it everywhere.

## Rebuilding

    python3 build.py          # index.html and print.html
    python3 build.py --pdf    # the PDF too (needs Chrome and Pillow)

Rebuild after changing `content/projects.json`, or to carry saved copy edits into the PDF.

## Changing the order, or adding a project

Projects appear in the order they are listed in `content/projects.json`. Add an entry, put its images in `assets/img/` as JPEGs, and rebuild.

## Publishing

Turn on GitHub Pages for the `main` branch (Settings, then Pages, then "Deploy from a branch", `main`, `/ (root)`). The site then lives at https://dccbryant.github.io/Portfolio/. On a free GitHub plan the repository must be public for Pages to work.

The page carries a `noindex` tag, so search engines are asked not to list it. Remove that line from `build.py` when you want it found.

The edit link is hidden on the public site. Add `#edit` to the address to open edit mode.
