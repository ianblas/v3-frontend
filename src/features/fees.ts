import type { Feature } from '../features'

export default {
  id: 'fees',
  name: 'Fee labels',
  description: 'Show the fee rate above each transaction',
  enabled: false,
  decorate(rider) {
    return { label: Number(rider.fee.toPrecision(3)).toString() }
  },
} satisfies Feature
