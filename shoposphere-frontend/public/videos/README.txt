Hang tutorial videos (hard print / hang frame):

  descko 05.mp4
  descko 09.mp4
  descko 01.mp4
  descko 02.mp4

This folder is copied to dist/videos/ on build. On Hostinger, place them at:

  public_html/videos/descko 05.mp4
  (same folder for all four files)

URLs used by the site (encoded spaces):

  /videos/descko%2005.mp4
  /videos/descko%2009.mp4
  /videos/descko%2001.mp4
  /videos/descko%2002.mp4

The old single file hang-frame.mp4 is no longer used — remove it if you still have it.

Verify in the browser: each URL must play the video file, not the shop homepage.

Performance: source files should be web-optimized (faststart + ~2.5 Mbps), not 60MB+ exports.
Run from shoposphere-frontend:  bash scripts/optimize-hang-videos.sh "descko 05.mp4" ...
Upload the .web.mp4 outputs to Hostinger using the original filenames.