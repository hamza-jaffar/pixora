use std::fs::OpenOptions;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};
pub(crate) fn reserve_output_path(
    directory: &Path,
    stem: &str,
    extension: &str,
) -> Result<PathBuf, String> {
    for suffix in 0u64.. {
        let filename = if suffix == 0 {
            format!("{stem}.{extension}")
        } else {
            format!("{stem}-{suffix}.{extension}")
        };
        let output = directory.join(filename);
        match OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&output)
        {
            Ok(_) => return Ok(output),
            Err(error) if error.kind() == ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(format!("Unable to create output file: {error}")),
        }
    }
    unreachable!()
}
