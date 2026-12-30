# Publishing to GitHub

**English** | [日本語](PUBLISHING.ja.md)

This folder is laid out to become one repository as it is.
Links in the README, the Colab notebook and `package.json` assume these names:

- Account: `ntakafumi`
- Repository: `hakoniwa-city`
- Branch: `main`

If yours differ, see "Changing the names" at the end.

## 1. Check before uploading

In a terminal, in this folder:

```
npm install --ignore-scripts
npm test
npm run check
```

Use Node.js 22. Only the source distribution build requires Terser.
Opening the built HTML requires no Node installation.
The Kinkaku tests use synthetic geometry when the private map is absent.
Run `HAKONIWA_REQUIRE_LOCAL=1 npm test` to require the local map.

The source check does not certify asset permissions, runtime performance or hosting.
Keep the playable ZIP and the HTML containing the character out of source history.

## 2. Update an existing repository

Push changes to a working branch and open a pull request into `main`.
Check the tests and the files to publish before merging.
For a release, select the updated commit on `main` and use the version from `package.json` prefixed with `v` as the tag.

### For a new repository

Create an empty public repository named `hakoniwa-city` on GitHub (do not add a README or license there). Then, in this folder:

```
git init -b main
git add .
git commit -m "HakoniwaCity 0.4.0"
git remote add origin https://github.com/ntakafumi/hakoniwa-city.git
git push -u origin main
```

- `examples-local/` (data built from real maps) is excluded by `.gitignore` and will not be uploaded.
- Uploading through the browser also works, but files whose names start with a dot (`.github`, `.gitignore`) are easy to miss. The commands above or GitHub Desktop are safer.

## 3. Check after uploading

| What | Where | Result |
|---|---|---|
| Test the browser build | Download this branch as a ZIP, unzip it and open `dist/hakoniwa.html` | The live GitHub Pages site stays unchanged |
| Actions | Actions tab | Tests and the single-file build run on every push |
| Description | About, at the top right of the repository | e.g. "Walkable 3D towns from maps, with three.js". Put the Pages URL under Website |

## 4. Check that it works

| Check | How | Expected |
|---|---|---|
| Browser | Open the Pages URL and press **Sample (fictional town)** | The town appears and the arrow keys move the character |
| Real place | Search for a place and press **Build the town** | A town appears within tens of seconds, with credits at the bottom right |
| Colab | Press **Open in Colab** in the README and run the cell | The same view appears inside the notebook |
| Library | Open `examples/minimal.html` through Pages (`…/examples/minimal.html`) | An autumn-evening town appears and is walkable |

Colab reads `dist/hakoniwa.html` from GitHub. After changing the program, rebuild it with `node tools/build-single.mjs` before pushing (`publish-check` does this for you).

## 5. What may be published

- The program, presets, fictional town and documents are all MIT and may be published.
- Before adding scene JSON, raw JSON, GLB or images of a real place, read "Publishing a town built from a real place" in `NOTICE.md`.
- Do not add character GLB files (the app lets each user open their own).

## Changing the names

If the account or repository name differs, replace `ntakafumi/hakoniwa-city` in:

- `README.md` and `README.ja.md` (Colab badge, Pages URL, jsDelivr URLs)
- `colab/HakoniwaCity_Colab.ipynb` (badge, and `repository` in the cell)
- `package.json` (`repository`, `homepage`, `bugs`)
- `docs/PUBLISHING.md` and `docs/PUBLISHING.ja.md`
