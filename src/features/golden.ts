import type { Feature } from '../features'

// Example contribution. Only this file needs to know what counts as a large rider.
export default {
  id: 'golden',
  name: 'Golden halos',
  description: 'Highlight large transactions',
  enabled: false,
  decorate(rider) {
    if (rider.streetScale == null ? rider.size === 5 : rider.streetScale >= 1.07)
      return { ring: 0xffbd17 }
  },
} satisfies Feature
