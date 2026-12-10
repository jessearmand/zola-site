#!/bin/sh
# Build the site with the Zola release the templates are written for, then
# compile `public/resume.pdf` from `content/pages/resume.md` with pinned Typst.
#
# A `zola` on PATH is not enough: Vercel pre-installs whatever the
# ZOLA_VERSION project env var names before running this script. Templates
# are only compatible within one minor release (0.23 brought Tera v2), so a
# PATH zola is used only when its major.minor matches; otherwise the pinned
# release is downloaded.
set -eu

ZOLA_PINNED="0.23.6"
ZOLA_SERIES="${ZOLA_PINNED%.*}"
ZOLA_DIR=".zola-bin"

TYPST_PINNED="0.15.1"
TYPST_DIR=".typst-bin"

zola_version() {
  "$1" --version | awk '{print $2}'
}

zola_release_target() {
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) echo "x86_64-unknown-linux-musl" ;;
    Linux-aarch64 | Linux-arm64) echo "aarch64-unknown-linux-gnu" ;;
    *) return 1 ;;
  esac
}

resolve_zola() {
  if command -v zola >/dev/null 2>&1; then
    version="$(zola_version zola || true)"
    case "$version" in
      "$ZOLA_SERIES" | "$ZOLA_SERIES".*)
        echo "zola"
        return 0
        ;;
    esac
  else
    version=""
  fi

  if [ -x "$ZOLA_DIR/zola" ]; then
    cached_version="$(zola_version "$ZOLA_DIR/zola" || true)"
    case "$cached_version" in
      "$ZOLA_SERIES" | "$ZOLA_SERIES".*)
        echo "$ZOLA_DIR/zola"
        return 0
        ;;
    esac
  fi

  if ! target="$(zola_release_target)"; then
    echo "zola ${ZOLA_SERIES}.x is required (found: ${version:-none})." >&2
    echo "Install it, for example: mise use zola@${ZOLA_PINNED}" >&2
    return 1
  fi

  echo "Using zola ${ZOLA_PINNED} (found: ${version:-none})" >&2
  mkdir -p "$ZOLA_DIR"
  curl -fsSL "https://github.com/getzola/zola/releases/download/v${ZOLA_PINNED}/zola-v${ZOLA_PINNED}-${target}.tar.gz" |
    tar xz -C "$ZOLA_DIR"
  echo "$ZOLA_DIR/zola"
}

typst_version() {
  "$1" --version | awk '{print $2}'
}

typst_release_target() {
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64) echo "x86_64-unknown-linux-musl" ;;
    Linux-aarch64 | Linux-arm64) echo "aarch64-unknown-linux-musl" ;;
    Darwin-arm64 | Darwin-aarch64) echo "aarch64-apple-darwin" ;;
    Darwin-x86_64) echo "x86_64-apple-darwin" ;;
    *) return 1 ;;
  esac
}

extract_typst_archive() {
  archive="$1"
  member="$2"
  dest="$3"

  if command -v xz >/dev/null 2>&1 && tar -xJf "$archive" -C "$(dirname "$dest")" --strip-components=1 "$member" 2>/dev/null; then
    chmod +x "$dest"
    return 0
  fi

  if command -v python3 >/dev/null 2>&1; then
    python3 - "$archive" "$member" "$dest" <<'PY'
import lzma
import shutil
import sys
import tarfile

archive, member, dest = sys.argv[1], sys.argv[2], sys.argv[3]
with lzma.open(archive) as xz_file, tarfile.open(fileobj=xz_file, mode="r|") as tf:
    for entry in tf:
        if entry.name == member:
            src = tf.extractfile(entry)
            if src is None:
                raise RuntimeError(f"Could not extract {member}")
            with open(dest, "wb") as out:
                shutil.copyfileobj(src, out)
            break
    else:
        raise RuntimeError(f"{member} not found in {archive}")
PY
    chmod +x "$dest"
    return 0
  fi

  echo "Cannot extract ${archive}: neither xz+tar nor python3 is available." >&2
  return 1
}

resolve_typst() {
  if command -v typst >/dev/null 2>&1; then
    version="$(typst_version typst || true)"
    if [ "$version" = "$TYPST_PINNED" ]; then
      echo "typst"
      return 0
    fi
  else
    version=""
  fi

  if [ -x "$TYPST_DIR/typst" ]; then
    cached_version="$(typst_version "$TYPST_DIR/typst" || true)"
    if [ "$cached_version" = "$TYPST_PINNED" ]; then
      echo "$TYPST_DIR/typst"
      return 0
    fi
  fi

  if [ "$(uname -s)" = "Darwin" ] && command -v typst >/dev/null 2>&1; then
    echo "Using local typst ${version:-unknown} on macOS (pinned: ${TYPST_PINNED})" >&2
    echo "typst"
    return 0
  fi

  if ! target="$(typst_release_target)"; then
    echo "typst ${TYPST_PINNED} is required (found: ${version:-none})." >&2
    echo "Install it from https://github.com/typst/typst/releases/tag/v${TYPST_PINNED}" >&2
    return 1
  fi

  echo "Using typst ${TYPST_PINNED} (found: ${version:-none})" >&2
  mkdir -p "$TYPST_DIR"
  archive="${TYPST_DIR}/typst-${TYPST_PINNED}-${target}.tar.xz"
  curl -fsSL "https://github.com/typst/typst/releases/download/v${TYPST_PINNED}/typst-${target}.tar.xz" -o "$archive"
  extract_typst_archive "$archive" "typst-${target}/typst" "$TYPST_DIR/typst"
  rm -f "$archive"
  echo "$TYPST_DIR/typst"
}

ZOLA_BIN="$(resolve_zola)"
"$ZOLA_BIN" build "$@"

TYPST_BIN="$(resolve_typst)"
mkdir -p "$TYPST_DIR"
RESUME_TYP="${TYPST_DIR}/resume.typ"
node --experimental-strip-types scripts/generate-resume-typst.ts content/pages/resume.md "$RESUME_TYP"
"$TYPST_BIN" compile --font-path fonts --ignore-system-fonts "$RESUME_TYP" public/resume.pdf
