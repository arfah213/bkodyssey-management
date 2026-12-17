import { formatDate, toISODate } from '../format'

export const backupDate = (last: string | null) => (last ? formatDate(toISODate(new Date(last))) : 'Never')
