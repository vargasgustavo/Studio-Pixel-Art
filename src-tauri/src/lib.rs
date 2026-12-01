use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Write;
use std::path::{Component, Path, PathBuf};

pub const PXFORGE_SCHEMA_VERSION: &str = "2.0.0";
pub const MAX_RECOMMENDED_DIMENSION: u32 = 512;
pub const MAX_HARD_DIMENSION: u32 = 2048;
pub const MAX_PROJECT_FILE_BYTES: usize = 64 * 1024 * 1024; // 64 MB
pub const PNG_SIGNATURE_BYTES: [u8; 8] = [137, 80, 78, 71, 13, 10, 26, 10];

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct AppMetadata {
    pub product_name: String,
    pub version: String,
    pub format_extension: String,
    pub format_schema_version: String,
    pub platform: String,
    pub arch: String,
    pub max_recommended_dimension: u32,
    pub max_hard_dimension: u32,
    pub offline_ready: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProjectValidationResult {
    pub valid: bool,
    pub width: u32,
    pub height: u32,
    pub bytes_per_cel: u64,
    pub estimated_total_bytes: u64,
    pub tier: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SaveFileReceipt {
    pub file_path: String,
    pub bytes_written: usize,
    pub atomic_committed: bool,
}

fn validate_safe_file_path(raw_path: &str, expected_extension: &str) -> Result<PathBuf, String> {
    let trimmed = raw_path.trim();
    if trimmed.is_empty() {
        return Err("O caminho do arquivo não pode estar vazio.".to_string());
    }

    let path = Path::new(trimmed);
    for comp in path.components() {
        if matches!(comp, Component::ParentDir) {
            return Err(
                "Caminho inválido: navegação '..' (path traversal) não é permitida.".to_string(),
            );
        }
    }

    let ext_ok = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case(expected_extension.trim_start_matches('.')))
        .unwrap_or(false);

    if !ext_ok {
        return Err(format!(
            "Extensão de arquivo inválida. Esperado '{}'.",
            expected_extension
        ));
    }

    Ok(path.to_path_buf())
}

fn write_bytes_atomically(target_path: &Path, bytes: &[u8]) -> Result<SaveFileReceipt, String> {
    if let Some(parent) = target_path.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            fs::create_dir_all(parent).map_err(|e| {
                format!(
                    "Falha ao criar diretório pai '{}': {}",
                    parent.display(),
                    e
                )
            })?;
        }
    }

    let mut tmp_os = target_path.as_os_str().to_os_string();
    tmp_os.push(".tmp");
    let tmp_path = PathBuf::from(tmp_os);

    {
        let mut tmp_file = File::create(&tmp_path).map_err(|e| {
            format!(
                "Falha ao criar arquivo temporário '{}': {}",
                tmp_path.display(),
                e
            )
        })?;

        tmp_file.write_all(bytes).map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            format!("Falha ao gravar dados no arquivo temporário: {}", e)
        })?;

        tmp_file.sync_all().map_err(|e| {
            let _ = fs::remove_file(&tmp_path);
            format!("Falha ao sincronizar blocos em disco (sync_all): {}", e)
        })?;
    }

    fs::rename(&tmp_path, target_path).map_err(|e| {
        let _ = fs::remove_file(&tmp_path);
        format!(
            "Falha no rename atômico para '{}': {}",
            target_path.display(),
            e
        )
    })?;

    Ok(SaveFileReceipt {
        file_path: target_path.to_string_lossy().to_string(),
        bytes_written: bytes.len(),
        atomic_committed: true,
    })
}

#[tauri::command]
fn get_app_metadata() -> AppMetadata {
    AppMetadata {
        product_name: "PixelForge Studio".to_string(),
        version: env!("CARGO_PKG_VERSION").to_string(),
        format_extension: ".pxforge".to_string(),
        format_schema_version: PXFORGE_SCHEMA_VERSION.to_string(),
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        max_recommended_dimension: MAX_RECOMMENDED_DIMENSION,
        max_hard_dimension: MAX_HARD_DIMENSION,
        offline_ready: true,
    }
}

#[tauri::command]
fn validate_project_dimensions(
    width: u32,
    height: u32,
    layer_count: u32,
    frame_count: u32,
) -> ProjectValidationResult {
    if width == 0 || height == 0 || layer_count == 0 || frame_count == 0 {
        return ProjectValidationResult {
            valid: false,
            width,
            height,
            bytes_per_cel: 0,
            estimated_total_bytes: 0,
            tier: "invalid".to_string(),
            message: "Dimensões, camadas e frames devem ser maiores que zero.".to_string(),
        };
    }

    if width > MAX_HARD_DIMENSION || height > MAX_HARD_DIMENSION {
        return ProjectValidationResult {
            valid: false,
            width,
            height,
            bytes_per_cel: 0,
            estimated_total_bytes: 0,
            tier: "invalid".to_string(),
            message: format!(
                "Dimensões excedem o limite máximo suportado de {}x{} pixels.",
                MAX_HARD_DIMENSION, MAX_HARD_DIMENSION
            ),
        };
    }

    let bytes_per_cel = u64::from(width) * u64::from(height) * 4;
    let estimated_total_bytes = bytes_per_cel
        .saturating_mul(u64::from(layer_count))
        .saturating_mul(u64::from(frame_count));

    let tier = if width <= MAX_RECOMMENDED_DIMENSION && height <= MAX_RECOMMENDED_DIMENSION {
        "optimal"
    } else {
        "high_memory"
    };

    let message = if tier == "optimal" {
        format!(
            "Resolução {}x{} validada ({} bytes por cel RGBA).",
            width, height, bytes_per_cel
        )
    } else {
        format!(
            "Resolução {}x{} acima da faixa recomendada (512x512); monitorar orçamento de memória.",
            width, height
        )
    };

    ProjectValidationResult {
        valid: true,
        width,
        height,
        bytes_per_cel,
        estimated_total_bytes,
        tier: tier.to_string(),
        message,
    }
}

#[tauri::command]
fn sanitize_project_name(raw_name: String) -> Result<String, String> {
    let trimmed = raw_name.trim();
    if trimmed.is_empty() {
        return Err("O nome do projeto não pode estar vazio.".to_string());
    }

    if trimmed.contains("..") || trimmed.contains('/') || trimmed.contains('\\') {
        return Err(
            "Nome de projeto inválido: separadores de diretório ou '..' não são permitidos."
                .to_string(),
        );
    }

    let sanitized: String = trimmed
        .chars()
        .filter(|c| !c.is_control() && !matches!(c, '<' | '>' | ':' | '"' | '|' | '?' | '*'))
        .collect();

    let final_name = sanitized.trim().to_string();
    if final_name.is_empty() {
        return Err("O nome do projeto contém apenas caracteres inválidos.".to_string());
    }

    Ok(final_name)
}

#[tauri::command]
fn save_pxforge_atomic(file_path: String, content: String) -> Result<SaveFileReceipt, String> {
    let target = validate_safe_file_path(&file_path, ".pxforge")?;
    if content.is_empty() || content.len() > MAX_PROJECT_FILE_BYTES {
        return Err("Conteúdo do projeto vazio ou excede o limite de 64 MB.".to_string());
    }

    let parsed: serde_json::Value = serde_json::from_str(&content)
        .map_err(|e| format!("Conteúdo JSON inválido para arquivo .pxforge: {}", e))?;

    let magic = parsed
        .get("manifest")
        .and_then(|m| m.get("magic"))
        .and_then(|v| v.as_str());
    if magic != Some("PXFORGE_STUDIO_PROJECT") {
        return Err("Cabeçalho manifest.magic inválido no arquivo .pxforge.".to_string());
    }

    write_bytes_atomically(&target, content.as_bytes())
}

#[tauri::command]
fn load_pxforge_file(file_path: String) -> Result<String, String> {
    let target = validate_safe_file_path(&file_path, ".pxforge")?;
    let meta = fs::metadata(&target)
        .map_err(|e| format!("Não foi possível acessar '{}': {}", target.display(), e))?;

    if meta.len() == 0 || meta.len() > MAX_PROJECT_FILE_BYTES as u64 {
        return Err(
            "Arquivo .pxforge vazio ou excede o tamanho máximo permitido (64 MB).".to_string(),
        );
    }

    let raw = fs::read_to_string(&target)
        .map_err(|e| format!("Erro ao ler arquivo .pxforge '{}': {}", target.display(), e))?;

    let parsed: serde_json::Value = serde_json::from_str(&raw)
        .map_err(|_| "Arquivo .pxforge corrompido: JSON malformado.".to_string())?;

    let magic = parsed
        .get("manifest")
        .and_then(|m| m.get("magic"))
        .and_then(|v| v.as_str());
    if magic != Some("PXFORGE_STUDIO_PROJECT") {
        return Err("Arquivo incompatível: assinatura PXFORGE_STUDIO_PROJECT ausente.".to_string());
    }

    Ok(raw)
}

#[tauri::command]
fn export_png_atomic(file_path: String, png_bytes: Vec<u8>) -> Result<SaveFileReceipt, String> {
    let target = validate_safe_file_path(&file_path, ".png")?;
    if png_bytes.len() < 33 || png_bytes.len() > MAX_PROJECT_FILE_BYTES {
        return Err("Bytes PNG inválidos ou excedem o limite seguro.".to_string());
    }

    if png_bytes[0..8] != PNG_SIGNATURE_BYTES {
        return Err("Assinatura binária PNG inválida.".to_string());
    }

    write_bytes_atomically(&target, &png_bytes)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_app_metadata,
            validate_project_dimensions,
            sanitize_project_name,
            save_pxforge_atomic,
            load_pxforge_file,
            export_png_atomic
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao inicializar a aplicação Tauri do PixelForge Studio");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_get_app_metadata_returns_expected_defaults() {
        let meta = get_app_metadata();
        assert_eq!(meta.product_name, "PixelForge Studio");
        assert_eq!(meta.format_extension, ".pxforge");
        assert_eq!(meta.format_schema_version, "2.0.0");
        assert!(meta.offline_ready);
        assert_eq!(meta.max_recommended_dimension, 512);
    }

    #[test]
    fn test_validate_project_dimensions_optimal_range() {
        let res = validate_project_dimensions(32, 32, 3, 4);
        assert!(res.valid);
        assert_eq!(res.tier, "optimal");
        assert_eq!(res.bytes_per_cel, 32 * 32 * 4);
        assert_eq!(res.estimated_total_bytes, 32 * 32 * 4 * 3 * 4);
    }

    #[test]
    fn test_validate_project_dimensions_rejects_zero_or_overflow() {
        let zero_res = validate_project_dimensions(0, 32, 1, 1);
        assert!(!zero_res.valid);
        assert_eq!(zero_res.tier, "invalid");

        let huge_res = validate_project_dimensions(4096, 4096, 1, 1);
        assert!(!huge_res.valid);
        assert_eq!(huge_res.tier, "invalid");
    }

    #[test]
    fn test_sanitize_project_name_blocks_path_traversal() {
        assert!(sanitize_project_name("../secret".to_string()).is_err());
        assert!(sanitize_project_name("folder/sprite".to_string()).is_err());
        assert!(sanitize_project_name("folder\\sprite".to_string()).is_err());
        assert_eq!(
            sanitize_project_name("  Heroi Medieval 01  ".to_string()).unwrap(),
            "Heroi Medieval 01"
        );
    }

    #[test]
    fn test_atomic_save_and_load_pxforge_roundtrip_and_security() {
        let mut temp_path = std::env::temp_dir();
        temp_path.push("pixelforge_test_roundtrip.pxforge");
        let path_str = temp_path.to_string_lossy().to_string();

        let sample_json = r#"{
            "manifest": {
                "magic": "PXFORGE_STUDIO_PROJECT",
                "schemaVersion": "1.0.0"
            },
            "document": { "name": "Teste" }
        }"#;

        let receipt = save_pxforge_atomic(path_str.clone(), sample_json.to_string()).unwrap();
        assert!(receipt.atomic_committed);
        assert_eq!(receipt.bytes_written, sample_json.len());

        let loaded = load_pxforge_file(path_str.clone()).unwrap();
        assert_eq!(loaded, sample_json);

        // Limpa o arquivo de teste
        let _ = fs::remove_file(&temp_path);

        // Rejeita path traversal e JSON corrompido
        assert!(save_pxforge_atomic("../evil.pxforge".to_string(), sample_json.to_string()).is_err());
        assert!(save_pxforge_atomic(path_str, "{corrupted".to_string()).is_err());
    }
}
