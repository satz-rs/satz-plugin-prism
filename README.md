# Prism.js for Satz

Colours code blocks in the reader's browser with [Prism.js](https://prismjs.com) 1.30.0.
It works the same for Markdown and AsciiDoc pages, loads only files from your
own site and needs no network when you build. With JavaScript off, readers see
the plain code.

## Installation

Start with a Satz site that has a layout and a visual theme.
[Verify a release](#verify-a-release) or [build a local module](#local-module).
Both methods set `MODULE`. From your site root, run

```sh
satz plugins install --local "$MODULE"
```

Append this table to `satz.toml`, using the version printed by the installer.

```toml
[[plugins]]
tag = "installed_source"
[plugins.value.key]
tag = "local"
value = { name = "satz-plugin-prism", version = "0.1.0" }
```

Load the script from each layout that uses it. For Sidebar, create
`templates/@satz-sidebar-layout/article.html`:

```jinja
{% extends "@satz-sidebar-layout/article.html" %}
{% block scripts %}{% include "components/prism.html" %}{% endblock %}
```

If you already override that block, add the `include` line to it.

It adds one script of about 73 KB (26 KB gzip) before Satz minifies it, and a
stylesheet of about 1 KB. Every page that includes the template loads both, even
a page without code.

## What it colours

It supports HTML/XML/SVG, CSS, JavaScript, TypeScript, Bash, C, C++, C#, diff, Docker, Go, INI, Java, JSON, Kotlin, Markdown, PowerShell, Python, Ruby, Rust, SQL, Swift, TOML and YAML.

These blocks stay exactly as Satz wrote them:

- a block with no language, or one the package does not know
- a block already coloured by `satz-plugin-syntect` or by Highlight.js
- any block inside an element with `data-satz-highlight="off"`

The build-time `satz-plugin-syntect` plugin wins wherever it produced colours.
Leave it out of `plugins` to colour everything in the browser. If you load both
browser packages, whichever is included first owns each block it knows.

## Colours

Tokens get the same `hl-*` classes as the build-time highlighter, so your theme
colours them in light and dark. The original Prism.js classes stay on each token
for use with an upstream stylesheet.

## Local module

Building the plugin from source requires [Bun](https://bun.sh/) and Rust.
From this checkout, run

```sh
bun install --frozen-lockfile --production --ignore-scripts
rustup target add wasm32-unknown-unknown
cargo build --locked --release --target wasm32-unknown-unknown
dir="${CARGO_TARGET_DIR:-$PWD/target}/wasm32-unknown-unknown/release"
export MODULE="$(cd "$dir" && pwd)/satz-plugin-prism.wasm"
cp "$dir/satz_plugin_prism.wasm" "$MODULE"
```

Cargo may hard-link the output. The copy gives Satz a standalone file to install.

## Verify a release

The signature and build attestation cover `satz-plugin-prism.wasm`.
Unpack the download before verification. Only install the module after
both checks pass. The same signature works on the installed bytes.

Use GitHub CLI and Cosign in an empty directory. Set `TAG` to the release tag
and `COMMIT` to the full commit ID you reviewed. Stop if either check fails.

```sh
set -eu
: "${TAG:?Set the reviewed release tag}" "${COMMIT:?Set the reviewed commit ID}"
repo=satz-rs/satz-plugin-prism
workflow="$repo/.github/workflows/artifacts.yml"
file=satz-plugin-prism.wasm
assets=$(gh release view "$TAG" --repo "$repo" --json assets --jq '.assets[].name')
download="$file"
if printf '%s\n' "$assets" | grep -Fxq "$file.gz"; then download="$file.gz"; fi
gh release download "$TAG" --repo "$repo" -p "$download" -p "$file.sigstore.json"
if [ "$download" != "$file" ]; then gzip -dk "$download"; fi
cosign verify-blob --bundle "$file.sigstore.json" \
  --certificate-identity "https://github.com/$workflow@refs/tags/$TAG" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com "$file"
gh attestation verify "$file" --repo "$repo" \
  --signer-workflow "$workflow" --source-ref "refs/tags/$TAG" \
  --source-digest "$COMMIT" --deny-self-hosted-runners
sha256sum "$download"
export MODULE="$PWD/$file"
```

## Project

[Contributing](CONTRIBUTING.md) · [Accessibility](ACCESSIBILITY.md) ·
[Security](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)

Licensed under [MIT](LICENSE-MIT) or [Apache-2.0](LICENSE-APACHE).

See [third-party notices](NOTICES.md) for the bundled browser library.
