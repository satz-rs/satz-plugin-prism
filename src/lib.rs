//! Prism.js for the browser, supplied as one template, script and stylesheet.
//! The guest only hands over static files. It never sees page content.
use satz_wit::bindings::components::{ComponentBundle, Context, File, Guest, Problem, Template};
use sha2::{Digest, Sha256};

satz_wit::embed_manifest!();
pub struct Component;

/// Load order matters: notice, setup, library, languages, adapter.
const SCRIPT: &str = concat!(
    include_str!("../client/notice.js"),
    "\n;\n",
    include_str!("../client/setup.js"),
    "\n;\n",
    include_str!("../vendor/prism-core.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-markup.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-css.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-clike.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-javascript.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-typescript.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-bash.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-c.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-cpp.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-csharp.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-diff.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-docker.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-go.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-ini.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-java.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-json.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-kotlin.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-markdown.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-powershell.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-python.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-ruby.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-rust.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-sql.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-swift.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-toml.min.js"),
    "\n;\n",
    include_str!("../vendor/prism-yaml.min.js"),
    "\n;\n",
    include_str!("../client/adapter.js")
);
const STYLE: &str = include_str!("../client/prism.css");

fn file(path: &str, media_type: &str, text: &str) -> File {
    File {
        path: path.into(),
        media_type: media_type.into(),
        bytes: text.as_bytes().to_vec(),
        digest: format!("{:x}", Sha256::digest(text)),
    }
}

impl Guest for Component {
    fn supply_components(_: Context) -> Result<ComponentBundle, Problem> {
        Ok(ComponentBundle {
            templates: vec![Template {
                name: "components/prism.html".into(),
                source: include_str!("../templates/prism.html").into(),
            }],
            assets: vec![
                file("components/prism.css", "text/css", STYLE),
                file("components/prism.js", "text/javascript", SCRIPT),
            ],
        })
    }
}
satz_wit::export_capabilities!(@typed Component);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn supplies_every_asset_its_template_names_with_a_matching_digest() {
        let bundle = Component::supply_components(Context {
            settings: None,
            resources: None,
        })
        .expect("component");
        assert_eq!(bundle.assets.len(), 2);
        for asset in &bundle.assets {
            let id = format!("theme:{}", asset.path);
            assert!(bundle.templates[0].source.contains(&id), "{id}");
            assert_eq!(asset.digest, format!("{:x}", Sha256::digest(&asset.bytes)));
        }
    }

    #[test]
    fn the_upstream_notice_is_code_so_minification_keeps_it() {
        let notice = include_str!("../client/notice.js");
        let assignment = notice.lines().nth(1).expect("assignment");
        assert!(assignment.starts_with("window.satz"));
        assert!(assignment.contains("Copyright (c)"));
        assert!(SCRIPT.starts_with(notice));
    }
}
