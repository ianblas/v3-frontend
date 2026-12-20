// Gallery-only synthetic hashes. The first 24 bytes keep lanes 4–7 clear.
// The last four bytes select a finish, dye seed and species ticket.
export function guestExample(species, variant, finish, dye = 0) {
  const prefix = '8da617bb000000008b65e8f100000000d88677e5000000007425e5f3'
  const threshold = [0, 80, 128, 168, 200, 224, 240, 250, 255][finish]
  const ticket = (variant * 150 + species) ^ 0x6c31
  const hex = (n, w) => n.toString(16).padStart(w, '0')
  return prefix + hex(threshold, 2) + hex(dye, 2) + hex(ticket, 4)
}
