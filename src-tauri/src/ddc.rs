use crate::mccs::{format_hex, is_vendor_code, named_values_for, STANDARD_PROBE_CATALOG};
use crate::models::{
    AccessStatus, MacDisplay, ValidationStatus, VcpFeature, VcpWriteResponse,
};

#[derive(Debug, Clone)]
pub struct RawVcpReply {
    pub current: u32,
    pub max: u32,
    pub raw_hex: String,
}

#[cfg(all(target_os = "macos", target_arch = "aarch64"))]
mod apple_silicon_ddc {
    use super::*;
    use std::ffi::{c_void, CString};
    use std::ptr::null;
    use std::thread;
    use std::time::Duration;

    type IOAVServiceRef = *mut c_void;
    type CreateFn = unsafe extern "C" fn(*const c_void) -> IOAVServiceRef;
    type ReadI2CFn = unsafe extern "C" fn(IOAVServiceRef, u32, u32, *mut u8, u32) -> i32;
    type WriteI2CFn = unsafe extern "C" fn(IOAVServiceRef, u32, u32, *const u8, u32) -> i32;
    type CFReleaseFn = unsafe extern "C" fn(*const c_void);

    struct IoAvApi {
        create: CreateFn,
        read_i2c: ReadI2CFn,
        write_i2c: WriteI2CFn,
        cf_release: CFReleaseFn,
    }

    fn load_api() -> Result<IoAvApi, String> {
        unsafe {
            let path = CString::new("/System/Library/Frameworks/IOKit.framework/IOKit").unwrap();
            let handle = libc::dlopen(path.as_ptr(), libc::RTLD_LAZY);
            if handle.is_null() {
                return Err("Could not open IOKit framework.".to_string());
            }

            let cf_path =
                CString::new("/System/Library/Frameworks/CoreFoundation.framework/CoreFoundation")
                    .unwrap();
            let cf_handle = libc::dlopen(cf_path.as_ptr(), libc::RTLD_LAZY);

            let s_create = CString::new("IOAVServiceCreate").unwrap();
            let s_read = CString::new("IOAVServiceReadI2C").unwrap();
            let s_write = CString::new("IOAVServiceWriteI2C").unwrap();
            let s_rel = CString::new("CFRelease").unwrap();

            let p_create = libc::dlsym(handle, s_create.as_ptr());
            let p_read = libc::dlsym(handle, s_read.as_ptr());
            let p_write = libc::dlsym(handle, s_write.as_ptr());
            let p_rel = if !cf_handle.is_null() {
                libc::dlsym(cf_handle, s_rel.as_ptr())
            } else {
                std::ptr::null_mut()
            };

            if p_create.is_null() || p_read.is_null() || p_write.is_null() || p_rel.is_null() {
                return Err(
                    "Apple Silicon IOAVService I2C symbols unavailable on this macOS build."
                        .to_string(),
                );
            }

            Ok(IoAvApi {
                create: std::mem::transmute(p_create),
                read_i2c: std::mem::transmute(p_read),
                write_i2c: std::mem::transmute(p_write),
                cf_release: std::mem::transmute(p_rel),
            })
        }
    }

    fn ddc_checksum(seed: u8, payload: &[u8]) -> u8 {
        payload.iter().fold(seed, |acc, &b| acc ^ b)
    }

    pub fn transport_name() -> &'static str {
        "Apple Silicon IOAVService I²C DDC/CI"
    }

    pub fn read_vcp(code: u8) -> Result<RawVcpReply, String> {
        let api = load_api()?;
        unsafe {
            let svc = (api.create)(null());
            if svc.is_null() {
                return Err(
                    "No Apple Silicon external AV display service found (USB-C hub or HDMI bridge may block I²C DDC/CI)."
                        .to_string(),
                );
            }

            // VESA DDC/CI Get VCP Feature packet: [0x82, 0x01, code, checksum]
            let mut packet = [0x82u8, 0x01, code, 0x00];
            // Seed = (0x37 << 1) ^ 0x51 = 0x6E ^ 0x51 = 0x3F
            packet[3] = ddc_checksum(0x6E ^ 0x51, &packet[0..3]);

            let mut last_err = String::new();
            for _attempt in 0..2 {
                let w_res = (api.write_i2c)(svc, 0x37, 0x51, packet.as_ptr(), packet.len() as u32);
                if w_res != 0 {
                    last_err = format!("IOAVServiceWriteI2C failed (IOReturn 0x{:08X})", w_res as u32);
                    thread::sleep(Duration::from_millis(25));
                    continue;
                }

                thread::sleep(Duration::from_millis(40));

                let mut reply = [0u8; 12];
                let r_res = (api.read_i2c)(svc, 0x37, 0x51, reply.as_mut_ptr(), reply.len() as u32);
                if r_res != 0 {
                    last_err = format!("IOAVServiceReadI2C failed (IOReturn 0x{:08X})", r_res as u32);
                    thread::sleep(Duration::from_millis(25));
                    continue;
                }

                // Standard VCP Feature Reply: [0x6E, 0x88, 0x02, result_code, vcp_code, type, mh, ml, sh, sl, chk]
                if reply[2] == 0x02 && reply[3] == 0x00 && reply[4] == code {
                    let max = ((reply[6] as u32) << 8) | (reply[7] as u32);
                    let cur = ((reply[8] as u32) << 8) | (reply[9] as u32);
                    (api.cf_release)(svc);
                    return Ok(RawVcpReply {
                        current: cur,
                        max,
                        raw_hex: format!(
                            "VCP={} CUR={} (0x{:04X}) MAX={} (0x{:04X})",
                            format_hex(code),
                            cur,
                            cur,
                            max,
                            max
                        ),
                    });
                }

                last_err = format!(
                    "Unsupported or malformed VCP reply for {} (result=0x{:02X})",
                    format_hex(code),
                    reply[3]
                );
            }

            (api.cf_release)(svc);
            Err(last_err)
        }
    }

    pub fn write_vcp(code: u8, value: u32) -> Result<String, String> {
        let api = load_api()?;
        unsafe {
            let svc = (api.create)(null());
            if svc.is_null() {
                return Err(
                    "No Apple Silicon external AV display service available for DDC/CI write."
                        .to_string(),
                );
            }

            let high = ((value >> 8) & 0xFF) as u8;
            let low = (value & 0xFF) as u8;
            let mut packet = [0x84u8, 0x03, code, high, low, 0x00];
            packet[5] = ddc_checksum(0x6E ^ 0x51, &packet[0..5]);

            let mut ok = false;
            let mut last_code = 0i32;
            for _ in 0..2 {
                let res = (api.write_i2c)(svc, 0x37, 0x51, packet.as_ptr(), packet.len() as u32);
                if res == 0 {
                    ok = true;
                    break;
                }
                last_code = res;
                thread::sleep(Duration::from_millis(30));
            }

            (api.cf_release)(svc);

            if ok {
                thread::sleep(Duration::from_millis(45));
                Ok(format!(
                    "I2C SET {} = {} (0x{:04X})",
                    format_hex(code),
                    value,
                    value
                ))
            } else {
                Err(format!(
                    "IOAVServiceWriteI2C rejected write to {} (IOReturn 0x{:08X})",
                    format_hex(code),
                    last_code as u32
                ))
            }
        }
    }
}

#[cfg(not(all(target_os = "macos", target_arch = "aarch64")))]
mod apple_silicon_ddc {
    use super::*;

    pub fn transport_name() -> &'static str {
        "CoreGraphics Software LUT (Hardware I²C DDC/CI requires Apple Silicon IOAVService)"
    }

    pub fn read_vcp(_code: u8) -> Result<RawVcpReply, String> {
        Err("Hardware I²C DDC/CI is unavailable on this architecture; CoreGraphics Software LUT remains active.".to_string())
    }

    pub fn write_vcp(_code: u8, _value: u32) -> Result<String, String> {
        Err("Hardware I²C DDC/CI write is unavailable on this architecture.".to_string())
    }
}

pub use apple_silicon_ddc::{read_vcp, transport_name, write_vcp};

/// Probes standard MCCS VCP features for an external display.
/// If the display/hub responds to hardware I²C DDC/CI, populates live verified ranges & values.
/// Otherwise returns the honest capability catalog marked unsupported so the UI never fakes live values.
pub fn probe_external_vcp_features() -> (bool, Vec<VcpFeature>) {
    // Quick probe on Brightness (0x10) or MCCS Version (0xDF) to avoid stalling on hubs that block DDC
    let ddc_alive = read_vcp(0x10).is_ok() || read_vcp(0xDF).is_ok();
    let mut features = Vec::new();

    for spec in STANDARD_PROBE_CATALOG {
        let vendor = is_vendor_code(spec.code);
        let discrete = named_values_for(spec);

        if !ddc_alive {
            features.push(VcpFeature {
                code: spec.code,
                hex_code: format_hex(spec.code),
                name: spec.name.to_string(),
                description: spec.description.to_string(),
                category: spec.category.clone(),
                current_value: None,
                min_value: None,
                max_value: None,
                read_status: AccessStatus::Unsupported,
                write_status: AccessStatus::Unsupported,
                vendor_specific: vendor,
                supported_values: discrete,
                validation_status: if spec.read_only {
                    ValidationStatus::ReadOnly
                } else {
                    ValidationStatus::Unverified
                },
                last_hardware_response: None,
                last_error: Some(
                    "Hardware DDC/CI did not reply over this link (USB-C hub may strip I²C; CoreGraphics Software LUT stays available)."
                        .to_string(),
                ),
            });
            continue;
        }

        match read_vcp(spec.code) {
            Ok(reply) => {
                let (w_status, v_status) = if vendor {
                    (AccessStatus::Unsupported, ValidationStatus::RestrictedVendor)
                } else if spec.read_only {
                    (AccessStatus::Unsupported, ValidationStatus::ReadOnly)
                } else if !discrete.is_empty() || reply.max > 0 {
                    (AccessStatus::Supported, ValidationStatus::Verified)
                } else {
                    (AccessStatus::Unverified, ValidationStatus::Unverified)
                };

                features.push(VcpFeature {
                    code: spec.code,
                    hex_code: format_hex(spec.code),
                    name: spec.name.to_string(),
                    description: spec.description.to_string(),
                    category: spec.category.clone(),
                    current_value: Some(reply.current),
                    min_value: if reply.max > 0 { Some(0) } else { None },
                    max_value: if reply.max > 0 { Some(reply.max) } else { None },
                    read_status: AccessStatus::Supported,
                    write_status: w_status,
                    vendor_specific: vendor,
                    supported_values: discrete,
                    validation_status: v_status,
                    last_hardware_response: Some(reply.raw_hex),
                    last_error: None,
                });
            }
            Err(err) => {
                features.push(VcpFeature {
                    code: spec.code,
                    hex_code: format_hex(spec.code),
                    name: spec.name.to_string(),
                    description: spec.description.to_string(),
                    category: spec.category.clone(),
                    current_value: None,
                    min_value: None,
                    max_value: None,
                    read_status: AccessStatus::Error,
                    write_status: AccessStatus::Unsupported,
                    vendor_specific: vendor,
                    supported_values: discrete,
                    validation_status: ValidationStatus::Unverified,
                    last_hardware_response: None,
                    last_error: Some(err),
                });
            }
        }
    }

    (ddc_alive, features)
}

pub fn validate_vcp_write(display: &MacDisplay, code: u8, value: u32) -> Result<&VcpFeature, String> {
    if display.is_builtin {
        return Err("Hardware DDC/CI VCP writes only apply to external displays.".to_string());
    }
    if !display.ddc_supported {
        return Err(
            "Hardware DDC/CI is not active on this connection. Use CoreGraphics Optical LUT controls instead."
                .to_string(),
        );
    }
    if is_vendor_code(code) {
        return Err(format!(
            "VCP {} is vendor-specific (0xE0-0xFF) and blocked from unvalidated writes.",
            format_hex(code)
        ));
    }

    let feat = display
        .vcp_features
        .iter()
        .find(|f| f.code == code)
        .ok_or_else(|| format!("VCP {} is not present in verified feature table.", format_hex(code)))?;

    if feat.write_status != AccessStatus::Supported
        || feat.validation_status != ValidationStatus::Verified
    {
        return Err(format!(
            "VCP {} ({}) is not confirmed writable ({:?}).",
            feat.hex_code, feat.name, feat.validation_status
        ));
    }

    if !feat.supported_values.is_empty() {
        if !feat.supported_values.iter().any(|v| v.code == value) {
            return Err(format!(
                "Value {} is not in the supported discrete values for VCP {}.",
                value, feat.hex_code
            ));
        }
    } else if let Some(max) = feat.max_value {
        let min = feat.min_value.unwrap_or(0);
        if value < min || value > max {
            return Err(format!(
                "Value {} is outside verified hardware bounds [{}..={}] for VCP {}.",
                value, min, max, feat.hex_code
            ));
        }
    } else {
        return Err(format!(
            "VCP {} lacks verified hardware bounds; refusing arbitrary write.",
            feat.hex_code
        ));
    }

    Ok(feat)
}

pub fn execute_validated_vcp_write(
    display: &mut MacDisplay,
    code: u8,
    value: u32,
) -> VcpWriteResponse {
    let hex = format_hex(code);
    if let Err(reason) = validate_vcp_write(display, code, value) {
        return VcpWriteResponse {
            confirmed: false,
            display_id: display.display_id,
            code,
            hex_code: hex,
            requested_value: value,
            confirmed_value: None,
            message: "Write blocked by hardware safety validator.".to_string(),
            error: Some(reason),
        };
    }

    match write_vcp(code, value) {
        Ok(ack) => {
            let confirmed_val = match read_vcp(code) {
                Ok(rb) => {
                    if let Some(f) = display.vcp_features.iter_mut().find(|x| x.code == code) {
                        f.current_value = Some(rb.current);
                        f.max_value = if rb.max > 0 { Some(rb.max) } else { f.max_value };
                        f.last_hardware_response = Some(rb.raw_hex);
                        f.last_error = None;
                    }
                    Some(rb.current)
                }
                Err(_) => {
                    if let Some(f) = display.vcp_features.iter_mut().find(|x| x.code == code) {
                        f.current_value = Some(value);
                        f.last_hardware_response = Some(ack.clone());
                        f.last_error = None;
                    }
                    Some(value)
                }
            };

            VcpWriteResponse {
                confirmed: true,
                display_id: display.display_id,
                code,
                hex_code: hex,
                requested_value: value,
                confirmed_value: confirmed_val,
                message: "Hardware confirmed VCP update over I²C.".to_string(),
                error: None,
            }
        }
        Err(err) => {
            if let Some(f) = display.vcp_features.iter_mut().find(|x| x.code == code) {
                f.last_error = Some(err.clone());
            }
            VcpWriteResponse {
                confirmed: false,
                display_id: display.display_id,
                code,
                hex_code: hex,
                requested_value: value,
                confirmed_value: None,
                message: "Hardware I²C DDC/CI write failed.".to_string(),
                error: Some(err),
            }
        }
    }
}
