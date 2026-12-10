#!/usr/bin/env bash
# Compatibility wrapper — delegates to the cross-platform Python installer (`pipeline/setup_sofa.py`).
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
exec python3 "$SCRIPT_DIR/setup_sofa.py" "$@"
