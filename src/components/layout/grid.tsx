import type { HTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

/** Twelve columns from 1024px, one column below. */
export const Grid = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('grid grid-cols-1 items-start gap-6 lg:grid-cols-12', className)} {...props} />
)

const column = 'flex min-w-0 flex-col gap-6'
export const Main = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => <div className={cn(column, 'lg:col-span-8', className)} {...props} />
export const Side = ({ className, ...props }: HTMLAttributes<HTMLDivElement>) => <div className={cn(column, 'lg:col-span-4', className)} {...props} />
