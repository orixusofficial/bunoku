export const candy = {
  bubblegum: '#F5AFC8',
  sky: '#91CCF4',
  mint: '#A8DFC1',
  lavender: '#C5B1EF',
  peach: '#FFC49E',
  lemon: '#FFE58A',
  coral: '#FF9992',
  aqua: '#91E3DE',
  cream: '#FFF1D6',
} as const

export const boardColors = {
  base: '#9C90AD',
  rim: candy.cream,
  seams: '#686079',
  mark: '#51455E',
} as const
