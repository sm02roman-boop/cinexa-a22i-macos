fn main() {
    let target = std::env::var("TARGET").unwrap_or_else(|_| "unknown".to_string());
    let profile = std::env::var("PROFILE").unwrap_or_else(|_| "debug".to_string());
    let channel =
        std::env::var("CINEXA_RELEASE_CHANNEL").unwrap_or_else(|_| "stable".to_string());

    println!("cargo:rustc-env=CINEXA_TARGET_TRIPLE={target}");
    println!("cargo:rustc-env=CINEXA_BUILD_PROFILE={profile}");
    println!("cargo:rustc-env=CINEXA_RELEASE_CHANNEL={channel}");
    println!("cargo:rerun-if-env-changed=CINEXA_RELEASE_CHANNEL");

    tauri_build::build();
}
