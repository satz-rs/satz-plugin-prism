use std::{env, fs, path::PathBuf};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // A JS string keeps the licence in the published script after minification.
    let package: serde_json::Value =
        serde_json::from_str(include_str!("node_modules/prismjs/package.json"))?;
    let version = package["version"]
        .as_str()
        .ok_or("missing upstream version")?;
    let license = include_str!("node_modules/prismjs/LICENSE");
    let notice = serde_json::to_string(&format!("prismjs {version}\n\n{license}"))?;
    let out = PathBuf::from(env::var_os("OUT_DIR").expect("Cargo output directory"));
    fs::write(
        out.join("notice.js"),
        format!("window.satzPrismNotice = {notice};\n"),
    )?;

    satz_wit::build::Plugin::builder(env!("CARGO_PKG_NAME"))
        .components()
        .build()
}
