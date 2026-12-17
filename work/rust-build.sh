#!/bin/sh
set -eu
RUSTC=${RUSTC:-rustc}
"$RUSTC" --edition 2021 --target wasm32-unknown-unknown --crate-type cdylib -C opt-level=3 -C strip=symbols -C panic=abort work/physics.rs -o work/physics.wasm
