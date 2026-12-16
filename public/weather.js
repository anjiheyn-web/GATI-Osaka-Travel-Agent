export function weatherSummary(data) {
  const c = data.current,
    mm = data.minutely_15.precipitation.slice(0, 3)
  if (
    !Number.isFinite(c.temperature_2m) ||
    mm.length < 3 ||
    !mm.every(Number.isFinite)
  )
    throw Error('예보가 불완전합니다.')
  return {
    time: c.time.replace('T', ' '),
    temp: c.temperature_2m,
    rain: mm.slice(1).some((v) => v > 0),
    current: mm[0],
    wind: c.wind_speed_10m,
  }
}
export async function forecast([lat, lng]) {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lng.toFixed(2),
    current: 'temperature_2m,precipitation,wind_speed_10m',
    minutely_15: 'precipitation',
    forecast_minutely_15: 4,
    timezone: 'Asia/Tokyo',
  })
  const r = await fetch(url, { signal: AbortSignal.timeout(9000) })
  if (!r.ok) throw Error('예보 응답 오류')
  return weatherSummary(await r.json())
}
export function due(event, now) {
  const mins =
    (Date.parse(event.date + 'T' + event.time + '+09:00') -
      Date.parse(now + '+09:00')) /
    60000
  return mins >= 0 && mins <= 30
}
