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