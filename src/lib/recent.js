// Places this visitor opened recently, kept only on their phone (localStorage), newest first.
// [{ buildingId, roomId|null, at }]. Never sent anywhere.
import { ref } from 'vue'

const KEY = 'campusnav.recent'
const MAX = 5

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(list) ? list.filter((x) => x && typeof x.buildingId === 'string') : []
  } catch {
    return []
  }
}

export const recentPlaces = ref(read())

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(recentPlaces.value))
  } catch {
    /* private mode / storage full: keep it in memory */
  }
}

/** Remember a place (a building, or a room in it). */
export function rememberPlace(buildingId, roomId = null) {
  const rest = recentPlaces.value.filter((x) => !(x.buildingId === buildingId && (x.roomId || null) === (roomId || null)))
  recentPlaces.value = [{ buildingId, roomId: roomId || null, at: Date.now() }, ...rest].slice(0, MAX)
  save()
}

export function clearRecent() {
  recentPlaces.value = []
  save()
}
