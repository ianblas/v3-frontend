import { projectAddress } from './venues.mjs'
// Shared by Pixi, canvas masks and inspector CSS in every theme.
export const hoverColor = '#52f7d4'
export const followColor = '#ffc438'
export const filterColor = '#bc38f5'

export function focusColor(followed) {
  return followed ? followColor : hoverColor
}

export function isFollowed(watch, id, row) {
  return (
    watch.includes(id) ||
    !!(row?.from && watch.includes(row.from)) ||
    !!(
      row?.to &&
      (watch.includes(row.to) || (watch.length > 0 && watch.includes(projectAddress(row.to))))
    )
  )
}
