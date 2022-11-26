export default function fileSizeFormat(bytes: number): string {
  const gigabytes = bytes/1024/1024/1024
  const megabytes = bytes/1024/1024
  if (gigabytes>1) {
    return `${gigabytes.toFixed(2)}GB`
  } else {
    return `${megabytes.toFixed(2)}MB`
  }
}