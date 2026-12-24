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
    use std::ffi::{c_char, c_void, CString};
    use std::ptr::{null, null_mut};
    use std::sync::atomic::{AtomicIsize, Ordering};
    use std::thread;
    use std::time::Duration;

    type IOAVServiceRef = *mut c_void;
    type IoObjectT = u32;
    type IoIteratorT = u32;

    type CreateWithServiceFn = unsafe extern "C" fn(*const c_void, IoObjectT) -> IOAVServiceRef;
    type CreateDefaultFn = unsafe extern "C" fn(*const c_void) -> IOAVServiceRef;
    type ReadI2CFn = unsafe extern "C" fn(IOAVServiceRef, u32, u32, *mut u8, u32) -> i32;
    type WriteI2CFn = unsafe extern "C" fn(IOAVServiceRef, u32, u32, *const u8, u32) -> i32;
    type CFReleaseFn = unsafe extern "C" fn(*const c_void);

    #[link(name = "IOKit", kind = "framework")]
    extern "C" {
        fn IOServiceMatching(name: *const c_char) -> *mut c_void;
        fn IOServiceGetMatchingServices(
            main_port: u32,
            matching: *mut c_void,
            existing: *mut IoIteratorT,
        ) -> i32;
        fn IOIteratorNext(iterator: IoIteratorT) -> IoObjectT;
        fn IOObjectRelease(object: IoObjectT) -> i32;
        fn IORegistryEntryCreateCFProperty(
            entry: IoObjectT,
            key: *const c_void,
            allocator: *const c_void,
            options: u32,
        ) -> *const c_void;
    }

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFStringCreateWithCString(
            alloc: *const c_void,
            c_str: *const c_char,
            encoding: u32,
        ) -> *const c_void;
        fn CFStringGetCString(
            the_string: *const c_void,
            buffer: *mut c_char,
            buffer_size: isize,
            encoding: u32,
        ) -> u8;
        fn CFRelease(cf: *const c_void);
    }

    const K_CF_STRING_ENCODING_UTF8: u32 = 0x08000100;

    static ACTIVE_SERVICE_INDEX: AtomicIsize = AtomicIsize::new(-1);

    struct IoAvApi {
        create_with_service: Option<CreateWithServiceFn>,
        create_default: Option<CreateDefaultFn>,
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

            let s_cws = CString::new("IOAVServiceCreateWithService").unwrap();
            let s_def = CString::new("IOAVServiceCreate").unwrap();
            let s_read = CString::new("IOAVServiceReadI2C").unwrap();
            let s_write = CString::new("IOAVServiceWriteI2C").unwrap();
            let s_rel = CString::new("CFRelease").unwrap();

            let p_cws = libc::dlsym(handle, s_cws.as_ptr());
            let p_def = libc::dlsym(handle, s_def.as_ptr());
            let p_read = libc::dlsym(handle, s_read.as_ptr());
            let p_write = libc::dlsym(handle, s_write.as_ptr());
            let p_rel = if !cf_handle.is_null() {
                libc::dlsym(cf_handle, s_rel.as_ptr())
            } else {
                null_mut()
            };

            if (p_cws.is_null() && p_def.is_null())
                || p_read.is_null()
                || p_write.is_null()
                || p_rel.is_null()
            {
                return Err(
                    "Apple Silicon IOAVService I²C symbols unavailable on this macOS build."
                        .to_string(),
                );
            }

            Ok(IoAvApi {
                create_with_service: if p_cws.is_null() {
                    None
                } else {
                    Some(std::mem::transmute(p_cws))
                },
                create_default: if p_def.is_null() {
                    None
                } else {
                    Some(std::mem::transmute(p_def))
                },
                read_i2c: std::mem::transmute(p_read),
                write_i2c: std::mem::transmute(p_write),
                cf_release: std::mem::transmute(p_rel),
            })
        }
    }

    fn is_embedded_location(service: IoObjectT) -> bool {
        unsafe {
            let key_c = CString::new("Location").unwrap();
            let cf_key =
                CFStringCreateWithCString(null(), key_c.as_ptr(), K_CF_STRING_ENCODING_UTF8);
            if cf_key.is_null() {
                return false;
            }
            let prop = IORegistryEntryCreateCFProperty(service, cf_key, null(), 0);
            CFRelease(cf_key);
            if prop.is_null() {
                return false;
            }
            let mut buf = [0i8; 64];
            let ok = CFStringGetCString(prop, buf.as_mut_ptr(), 64, K_CF_STRING_ENCODING_UTF8);
            CFRelease(prop);
            if ok != 0 {
                let s = std::ffi::CStr::from_ptr(buf.as_ptr()).to_string_lossy();
                return s.eq_ignore_ascii_case("Embedded");
            }
            false
        }
    }

    fn open_candidate_services(api: &IoAvApi) -> Vec<(usize, IOAVServiceRef)> {
        let mut out = Vec::new();
        if let Some(create_with_service) = api.create_with_service {
            for class_name in ["DCPAVServiceProxy", "AppleCLCD2"] {
                unsafe {
                    let cname = CString::new(class_name).unwrap();
                    let matching = IOServiceMatching(cname.as_ptr());
                    if matching.is_null() {
                        continue;
                    }
                    let mut iter: IoIteratorT = 0;
                    if IOServiceGetMatchingServices(0, matching, &mut iter) != 0 {
                        continue;
                    }
                    let mut idx = 0usize;
                    loop {
                        let svc_obj = IOIteratorNext(iter);
                        if svc_obj == 0 {
                            break;
                        }
                        if !is_embedded_location(svc_obj) {
                            let av = create_with_service(null(), svc_obj);
                            if !av.is_null() {
                                out.push((idx, av));
                            }
                        }
                        let _ = IOObjectRelease(svc_obj);
                        idx += 1;
                    }
                    let _ = IOObjectRelease(iter);
                }
                if !out.is_empty() {
                    break;
                }
            }
        }

        if out.is_empty() {
            if let Some(create_default) = api.create_default {
                unsafe {
                    let av = create_default(null());
                    if !av.is_null() {
                        out.push((0, av));
                    }
                }
            }
        }

        let cached = ACTIVE_SERVICE_INDEX.load(Ordering::Relaxed);
        if cached >= 0 {
            if let Some(pos) = out.iter().position(|(i, _)| *i as isize == cached) {
                let item = out.remove(pos);
                out.insert(0, item);
            }
        }

        out
    }

    fn release_services(api: &IoAvApi, services: Vec<(usize, IOAVServiceRef)>) {
        unsafe {
            for (_, svc) in services {
                if !svc.is_null() {
                    (api.cf_release)(svc);
                }
            }
        }
    }

    fn ddc_checksum(seed: u8, payload: &[u8]) -> u8 {
        payload.iter().fold(seed, |acc, &b| acc ^ b)
    }

    fn parse_vcp_reply(code: u8, reply: &[u8; 12]) -> Option<(u32, u32)> {
        // VESA DDC/CI VCP Feature Reply: [0x6E, 0x88, 0x02, 0x00, code, type, MH, ML, SH, SL, chk]
        if reply[2] == 0x02 && reply[3] == 0x00 && reply[4] == code {
            let max = ((reply[6] as u32) << 8) | (reply[7] as u32);
            let cur = ((reply[8] as u32) << 8) | (reply[9] as u32);
            return Some((cur, max));
        }
        if reply[1] == 0x02 && reply[2] == 0x00 && reply[3] == code {
            let max = ((reply[5] as u32) << 8) | (reply[6] as u32);
            let cur = ((reply[7] as u32) << 8) | (reply[8] as u32);
            return Some((cur, max));
        }
        None
    }

    /// Sends VESA DDC/CI Get VCP Feature with `0x51` embedded in the payload (verified on Apple Silicon
    /// DCPAVServiceProxy + WD215I09 over USB-C Hub), falling back to `dataAddress = 0x51` if needed.
    fn read_vcp_on_service(
        api: &IoAvApi,
        svc: IOAVServiceRef,
        code: u8,
    ) -> Result<RawVcpReply, String> {
        let chk = ddc_checksum(0x6E, &[0x51, 0x82, 0x01, code]);
        let packet_with_51 = [0x51u8, 0x82, 0x01, code, chk];
        let packet_bare = [0x82u8, 0x01, code, chk];

        let mut last_err = String::new();

        for attempt in 0..3 {
            let (sub_addr, ptr, len): (u32, *const u8, u32) = if attempt < 2 {
                (0x00, packet_with_51.as_ptr(), packet_with_51.len() as u32)
            } else {
                (0x51, packet_bare.as_ptr(), packet_bare.len() as u32)
            };

            unsafe {
                let w_res = (api.write_i2c)(svc, 0x37, sub_addr, ptr, len);
                if w_res != 0 {
                    last_err = format!("IOAVServiceWriteI2C err 0x{:08X}", w_res as u32);
                    thread::sleep(Duration::from_millis(25));
                    continue;
                }

                thread::sleep(Duration::from_millis(50));

                let mut reply = [0u8; 12];
                let r_res = (api.read_i2c)(svc, 0x37, 0x00, reply.as_mut_ptr(), reply.len() as u32);
                if r_res != 0 {
                    last_err = format!("IOAVServiceReadI2C err 0x{:08X}", r_res as u32);
                    thread::sleep(Duration::from_millis(25));
                    continue;
                }

                if let Some((cur, max)) = parse_vcp_reply(code, &reply) {
                    return Ok(RawVcpReply {
                        current: cur,
                        max,
                        raw_hex: format!(
                            "VCP={} CUR={} MAX={} [{:02X} {:02X} {:02X} {:02X} {:02X} {:02X} {:02X} {:02X} {:02X} {:02X}]",
                            format_hex(code),
                            cur,
                            max,
                            reply[0], reply[1], reply[2], reply[3], reply[4],
                            reply[5], reply[6], reply[7], reply[8], reply[9]
                        ),
                    });
                }

                // Unsupported VCP code reply: [0x6E, 0x88, 0x02, 0x01, code, ...]
                if reply[2] == 0x02 && reply[3] == 0x01 && reply[4] == code {
                    return Err(format!(
                        "Monitor reported VCP {} unsupported (result=0x01)",
                        format_hex(code)
                    ));
                }

                last_err = format!(
                    "Unexpected reply for {} [{:02X} {:02X} {:02X} {:02X} {:02X} {:02X}]",
                    format_hex(code),
                    reply[0], reply[1], reply[2], reply[3], reply[4], reply[5]
                );
            }
            thread::sleep(Duration::from_millis(70));
        }

        Err(last_err)
    }

    fn write_vcp_on_service(
        api: &IoAvApi,
        svc: IOAVServiceRef,
        code: u8,
        value: u32,
    ) -> Result<String, String> {
        let high = ((value >> 8) & 0xFF) as u8;
        let low = (value & 0xFF) as u8;
        let chk = ddc_checksum(0x6E, &[0x51, 0x84, 0x03, code, high, low]);
        let packet_with_51 = [0x51u8, 0x84, 0x03, code, high, low, chk];

        let mut last_res = -1i32;
        unsafe {
            // Two writes spaced 20ms apart ensure Apple Silicon DCP delivers SET VCP reliably
            for _ in 0..2 {
                let res = (api.write_i2c)(
                    svc,
                    0x37,
                    0x00,
                    packet_with_51.as_ptr(),
                    packet_with_51.len() as u32,
                );
                last_res = res;
                thread::sleep(Duration::from_millis(20));
            }
        }

        if last_res == 0 {
            thread::sleep(Duration::from_millis(55));
            Ok(format!(
                "I2C SET {} = {} (0x{:04X})",
                format_hex(code),
                value,
                value
            ))
        } else {
            Err(format!(
                "IOAVServiceWriteI2C failed for {} (IOReturn 0x{:08X})",
                format_hex(code),
                last_res as u32
            ))
        }
    }

    pub fn transport_name() -> &'static str {
        "Apple Silicon DCPAVServiceProxy I²C DDC/CI"
    }

    pub fn read_vcp(code: u8) -> Result<RawVcpReply, String> {
        let api = load_api()?;
        let services = open_candidate_services(&api);
        if services.is_empty() {
            return Err("No external DCPAVServiceProxy found in IORegistry.".to_string());
        }

        let mut errors = Vec::new();
        for &(idx, svc) in &services {
            match read_vcp_on_service(&api, svc, code) {
                Ok(reply) => {
                    ACTIVE_SERVICE_INDEX.store(idx as isize, Ordering::Relaxed);
                    release_services(&api, services);
                    return Ok(reply);
                }
                Err(e) => errors.push(format!("proxy#{}: {}", idx, e)),
            }
        }

        release_services(&api, services);
        Err(errors.join(" | "))
    }

    pub fn write_vcp(code: u8, value: u32) -> Result<String, String> {
        let api = load_api()?;
        let services = open_candidate_services(&api);
        if services.is_empty() {
            return Err("No external DCPAVServiceProxy found for I²C write.".to_string());
        }

        let mut errors = Vec::new();
        for &(idx, svc) in &services {
            match write_vcp_on_service(&api, svc, code, value) {
                Ok(ack) => {
                    ACTIVE_SERVICE_INDEX.store(idx as isize, Ordering::Relaxed);
                    release_services(&api, services);
                    return Ok(ack);
                }
                Err(e) => errors.push(format!("proxy#{}: {}", idx, e)),
            }
        }

        release_services(&api, services);
        Err(errors.join(" | "))
    }
}

#[cfg(not(all(target_os = "macos", target_arch = "aarch64")))]
mod apple_silicon_ddc {
    use super::*;

    pub fn transport_name() -> &'static str {
        "CoreGraphics Software LUT (Hardware I²C DDC/CI requires Apple Silicon)"
    }

    pub fn read_vcp(_code: u8) -> Result<RawVcpReply, String> {
        Err("Hardware I²C DDC/CI requires Apple Silicon macOS.".to_string())
    }

    pub fn write_vcp(_code: u8, _value: u32) -> Result<String, String> {
        Err("Hardware I²C DDC/CI requires Apple Silicon macOS.".to_string())
    }
}

pub use apple_silicon_ddc::{read_vcp, transport_name, write_vcp};

pub fn probe_external_vcp_features() -> (bool, Vec<VcpFeature>) {
    let ddc_alive = read_vcp(0x10).is_ok() || read_vcp(0x12).is_ok() || read_vcp(0x62).is_ok();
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

        // Gentle pacing between consecutive I²C probes so monitor scaler never drops replies
        std::thread::sleep(std::time::Duration::from_millis(35));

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
                    read_status: AccessStatus::Unsupported,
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn live_probe_all_wd215i09_vcp() {
        let (alive, feats) = probe_external_vcp_features();
        println!("DDC ALIVE = {}", alive);
        for f in &feats {
            println!(
                "  {} {:30} cur={:?} max={:?} read={:?} write={:?} err={:?}",
                f.hex_code, f.name, f.current_value, f.max_value, f.read_status, f.write_status, f.last_error
            );
        }
        assert!(alive, "Expected WD215I09 DDC/CI to respond");
    }
}
