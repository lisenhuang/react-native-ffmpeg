# Change log
* 1.1.2(12)
  * remove webview background transparent
  * use contentMode property of webview to decide pc mode

# content-type
* video/mp4
* application/x-mpegURL -> m3u8
* application/vnd.apple.mpegURL -> m3u8
* video/MP2T -> .ts file
# about relative url
* if start with "/", then prefix is root path
* if start with "./" or "../" or '', then prefix is relative path

# FFmpeg Download Stall Recovery
## Progressive Writing
FFmpeg uses `-c copy -f mp4` which writes video segments progressively to the MP4 container as they arrive from the m3u8 stream. This means:
* Video data is written incrementally during download, not all at the end
* If the download is interrupted or stalls, the MP4 file is still valid and playable
* The partially-written file contains all the segments downloaded up to that point
* A user can watch the video up to where it was cut off

## Stall Detection & Auto-Recovery
* A watchdog timer monitors download progress and becomes active once 95% is reached
* If no progress updates are received for 60 seconds while at 95%+, the watchdog force-cancels the FFmpeg process
* The incomplete MP4 file is saved and marked as downloaded
* This allows graceful recovery from stalls instead of waiting indefinitely

## Separate Watchdog per Download
* Each active m3u8 download has its own independent watchdog timer
* If one download stalls, only that specific download is force-cancelled
* Other concurrent downloads continue unaffected
* Each watchdog only monitors and controls its own FFmpeg process