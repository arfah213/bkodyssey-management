import { chip } from './multi-select-chips'
import { TextInput, type TextInputProps } from './input'

const quick = [15, 30, 45, 60, 90]

type Props = Omit<TextInputProps, 'value' | 'onChange' | 'type' | 'trailing'> & {
  value: string
  onValueChange: (value: string) => void
  /** Off in tight places such as a table row. */
  shortcuts?: boolean
}

/** Seconds, with a "sec" suffix and one-tap common lengths. */
export function DurationInput({ value, onValueChange, shortcuts = true, disabled, ...props }: Props) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <TextInput
        inputMode="numeric"
        autoComplete="off"
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        trailing={<span className="text-muted">sec</span>}
        {...props}
      />
      {shortcuts && (
        <div role="group" aria-label="Common durations" className="flex flex-wrap gap-1.5">
          {quick.map((seconds) => (
            <button
              key={seconds}
              type="button"
              disabled={disabled}
              aria-pressed={value === String(seconds)}
              aria-label={`${seconds} seconds`}
              className={`${chip(value === String(seconds))} min-w-11 justify-center !px-3`}
              onClick={() => onValueChange(String(seconds))}
            >
              {seconds}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
