//! Windows integration for the settings that reach outside the process:
//! the per-user startup entry and the tray/close behaviour flag.

/// Registry value name under `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`.
const RUN_KEY: &str = "OrbForge";

/// Adds or removes the per-user startup entry. The path is quoted so a space in
/// the install directory does not split the command line.
#[cfg(windows)]
pub fn set_launch_on_startup(enabled: bool) -> Result<(), String> {
    use winreg::enums::{HKEY_CURRENT_USER, KEY_CREATE_SUB_KEY, KEY_SET_VALUE};
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (key, _) = hkcu
        .create_subkey_with_flags(
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            KEY_SET_VALUE | KEY_CREATE_SUB_KEY,
        )
        .map_err(|err| format!("could not open the Run key: {err}"))?;

    if enabled {
        let exe = std::env::current_exe().map_err(|err| format!("no exe path: {err}"))?;
        let value = format!("\"{}\"", exe.display());
        key.set_value(RUN_KEY, &value)
            .map_err(|err| format!("could not write the Run entry: {err}"))
    } else {
        match key.delete_value(RUN_KEY) {
            Ok(()) => Ok(()),
            // Nothing to remove is the desired end state, not a failure.
            Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(err) => Err(format!("could not remove the Run entry: {err}")),
        }
    }
}

#[cfg(not(windows))]
pub fn set_launch_on_startup(_enabled: bool) -> Result<(), String> {
    Err("launch on startup is only implemented on Windows".into())
}

/// True when the per-user startup entry is present, whatever wrote it.
#[cfg(windows)]
pub fn launch_on_startup_enabled() -> bool {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Run")
        .and_then(|key| key.get_value::<String, _>(RUN_KEY))
        .is_ok()
}

#[cfg(not(windows))]
pub fn launch_on_startup_enabled() -> bool {
    false
}
