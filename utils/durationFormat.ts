export default function durationFormat(duration: number): string {
  if (duration<1) return ''
  const hour = Math.floor(duration/3600)
  const minute = Math.floor( (duration-hour*3600)/60 )
  const second = Math.ceil(duration%60)
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:${second.toString().padStart(2, '0')}`
}