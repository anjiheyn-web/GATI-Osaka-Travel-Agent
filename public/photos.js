export function photoStore(kind, op = 'get', image) {
  const key = 'gati-image-' + kind
  if (op === 'clear')
    return ['숙소', '항공권'].forEach((k) => photoStore(k, 'delete'))
  if (op === 'delete') return localStorage.removeItem(key)
  if (op === 'put') return localStorage.setItem(key, image)
  return localStorage.getItem(key)
}
export async function normalize(file) {
  if (
    !file ||
    file.size > 12000000 ||
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
  )
    throw Error('12MB 이하의 JPG, PNG, WebP 사진을 선택해 주세요.')
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const factor = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height))
  canvas.width = bitmap.width * factor
  canvas.height = bitmap.height * factor
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.86, 0.72, 0.55, 0.4]) {
    const data = canvas.toDataURL('image/jpeg', quality)
    if (data.length < 900000) return data
  }
  throw Error('이미지가 너무 커요. 필요한 부분만 잘라 주세요.')
}
