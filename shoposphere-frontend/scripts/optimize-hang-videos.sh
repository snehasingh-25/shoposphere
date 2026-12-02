#!/usr/bin/env bash
# Re-encode hang tutorials for web: smaller size, faststart (moov at front), smooth streaming.
# Requires: ffmpeg
#
# Usage:
#   ./scripts/optimize-hang-videos.sh /path/to/source/*.mp4
# Outputs: descko-05.web.mp4 (upload to Hostinger as "descko 05.mp4" after backup)
#
# Target: ~2.5 Mbps — ~7–8 MB for a 24s clip instead of 60+ MB.

set -euo pipefail

OUT_DIR="${OUT_DIR:-./optimized-hang-videos}"
mkdir -p "$OUT_DIR"

encode_one() {
  local infile="$1"
  local base
  base="$(basename "$infile" .mp4)"
  local outfile="$OUT_DIR/${base}.web.mp4"

  echo "→ $infile"
  ffmpeg -y -i "$infile" \
    -vf "scale='min(720,iw)':-2" \
    -c:v libx264 -profile:v main -preset slow -crf 23 \
    -maxrate 2500k -bufsize 5000k \
    -pix_fmt yuv420p \
    -movflags +faststart \
    -c:a aac -b:a 96k -ac 1 \
    "$outfile"

  echo "   wrote $outfile ($(du -h "$outfile" | cut -f1))"
}

if [[ $# -eq 0 ]]; then
  echo "Pass input MP4 paths, e.g.:"
  echo "  $0 ~/Downloads/descko\\ 05.mp4"
  exit 1
fi

for f in "$@"; do
  encode_one "$f"
done

echo ""
echo "Upload each .web.mp4 to Hostinger public_html/videos/ using the original filename"
echo "(e.g. rename descko\\ 05.web.mp4 → descko 05.mp4 on the server)."