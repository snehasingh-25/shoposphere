#!/usr/bin/env bash
# Download current Hostinger hang clips, re-encode for web, output upload-ready files.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORKDIR="$ROOT/optimized-hang-videos"
SRC="$WORKDIR/source"
OUT="$WORKDIR/upload-ready"

mkdir -p "$SRC" "$OUT"

declare -A URLS=(
  ["descko 05.mp4"]="https://descko.in/videos/descko%2005.mp4"
  ["descko 09.mp4"]="https://descko.in/videos/descko%2009.mp4"
  ["descko 01.mp4"]="https://descko.in/videos/descko%2001.mp4"
  ["descko 02.mp4"]="https://descko.in/videos/descko%2002.mp4"
)

for name in "descko 05.mp4" "descko 09.mp4" "descko 01.mp4" "descko 02.mp4"; do
  dest="$SRC/$name"
  if [[ ! -f "$dest" ]]; then
    echo "Downloading $name …"
    curl -fL --progress-bar -o "$dest" "${URLS[$name]}"
  else
    echo "Using existing source $name"
  fi
done

encode_one() {
  local infile="$1"
  local name
  name="$(basename "$infile")"
  local outfile="$OUT/$name"

  echo "Encoding $name …"
  ffmpeg -hide_banner -loglevel error -y -i "$infile" \
    -vf "scale='min(720,iw)':-2" \
    -c:v libx264 -profile:v main -preset fast -crf 23 \
    -maxrate 2200k -bufsize 4400k \
    -pix_fmt yuv420p \
    -movflags +faststart \
    -c:a aac -b:a 96k -ac 1 \
    "$outfile"

  local before after
  before="$(du -h "$infile" | cut -f1)"
  after="$(du -h "$outfile" | cut -f1)"
  echo "   $name: $before → $after"
  ffprobe -v error -show_entries format=bit_rate,duration -of csv=p=0 "$outfile" 2>/dev/null | while IFS=, read -r dur br; do
    echo "   duration=${dur}s avg_bitrate=${br} bps"
  done
}

for f in "$SRC"/descko\ *.mp4; do
  [[ -f "$f" ]] || continue
  encode_one "$f"
done

cat > "$WORKDIR/UPLOAD-TO-HOSTINGER.txt" <<'EOF'
Upload every file in upload-ready/ to:
  public_html/videos/

Replace the existing descko 01–05, 09 MP4s (backup the old ones first).

Then hard-refresh the product page (Ctrl+Shift+R).
EOF

echo ""
echo "Done. Files ready in: $OUT"
echo "See $WORKDIR/UPLOAD-TO-HOSTINGER.txt"