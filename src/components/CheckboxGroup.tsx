type Props<T extends string> = {
  legend: string
  hint?: string
  options: T[]
  labels: Record<T, string>
  value: T[]
  onChange: (next: T[]) => void
  disabled?: boolean
}

export default function CheckboxGroup<T extends string>({
  legend, hint, options, labels, value, onChange, disabled,
}: Props<T>) {
  function toggle(option: T) {
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option])
  }
  return (
    <fieldset className="field" disabled={disabled}>
      <legend>{legend}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="chips">
        {options.map((option) => (
          <label key={option} className={`chip ${value.includes(option) ? 'chip-on' : ''}`}>
            <input type="checkbox" checked={value.includes(option)} onChange={() => toggle(option)} />
            {labels[option]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
