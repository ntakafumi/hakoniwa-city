# landmarks/ — add your own symbols / 自分のシンボルを足す場所

Put landmark packs here. A pack is one JSON file; list its name in `index.json`.
ここにランドマークのパック(JSON 1個)を置き、`index.json` に名前を足すと、起動時に読み込まれます。

- `my-landmarks.json` — yours. Starts empty. / 自分用(最初は空)。
- Japan's well-known symbols are built in (`src/landmarks/japan.js`). / 日本の有名なシンボルは本体に入っています。
- In the single-file build (`dist/hakoniwa.html`), open a pack with **Open JSON** instead. / 1ファイル版では「JSON を開く」でパックを開きます。

How to write an entry, and a prompt for having an AI write one: `docs/LANDMARKS.md`, `prompts/LANDMARK_AI.md`.
書き方と、生成AIに書かせるためのプロンプト: `docs/LANDMARKS.md`、`prompts/LANDMARK_AI.md`。

Updating only this folder (and `src/landmarks/`) is enough to add landmarks; nothing else needs to change.
このフォルダ(と `src/landmarks/`)だけを更新すれば、ランドマークを増やせます。
