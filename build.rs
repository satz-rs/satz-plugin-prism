fn main() -> Result<(), Box<dyn std::error::Error>> {
    satz_wit::build::Plugin::builder(env!("CARGO_PKG_NAME"))
        .components()
        .build()
}
