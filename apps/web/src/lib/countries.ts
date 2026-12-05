import world from '../assets/world.json'

export interface WorldLocation {
  id: string
  name: string
  path: string
}

export const worldMap = world as {
  label: string
  viewBox: string
  locations: WorldLocation[]
}

const names = new Map(worldMap.locations.map((location) => [location.id, location.name]))

export function countryName(code: string | null | undefined): string {
  if (!code || code === 'XX') {
    return ''
  }
  return names.get(code.toLowerCase()) ?? code.toUpperCase()
}
