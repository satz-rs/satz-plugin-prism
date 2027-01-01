# Notices

The Wasm module embeds scripts from `prismjs` (MIT).
[package.json](package.json) pins the version and [bun.lock](bun.lock) records
the package checksum. The build reads the licence from the installed package
and includes it in the published script as `window.satzPrismNotice`.
