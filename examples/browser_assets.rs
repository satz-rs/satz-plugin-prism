//! Write the assets returned by the guest so browser tests exercise the shipped bytes.
use satz_plugin_prism::Component;
use satz_wit::bindings::components::{Context, Guest};
use std::{env, fs, path::PathBuf};

fn main() -> std::io::Result<()> {
    let output = PathBuf::from(env::args_os().nth(1).expect("output directory"));
    let bundle = Component::supply_components(Context {
        settings: None,
        resources: None,
    })
    .expect("component assets");
    for asset in bundle.assets {
        let name = asset
            .path
            .strip_prefix("components/")
            .expect("component path");
        fs::write(output.join(name), asset.bytes)?;
    }
    Ok(())
}
