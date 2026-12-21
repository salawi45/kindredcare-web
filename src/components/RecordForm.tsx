import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Failure } from '@/api/client'
import { CheckList } from '@/components/CheckList'
import { FailureNotice } from '@/components/FailureNotice'
import { FilePicker } from '@/components/FilePicker'
import { FormField } from '@/components/FormField'
import { FormErrors } from '@/components/Notice'
import { Button, buttonVariants } from '@/components/ui/button'
import { formCardClassName } from '@/components/ui/card'
import { ChipFilter } from '@/components/ui/chip-filter'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import type { ChosenFile } from '@/lib/files'
import type { RecordFormState } from '@/hooks/useRecordForm'
import { cn } from '@/lib/utils'

/** The names of the fields that hold a value of one kind. */
type FieldsOf<Draft, Value> = {
  [Name in keyof Draft]: Draft[Name] extends Value ? Name : never
}[keyof Draft] &
  string

interface RecordFormProps<Draft extends object> {
  form: RecordFormState<Draft>
  /** Where Cancel goes. Without it there is no Cancel. */
  cancelTo?: string
  /** For a form that a button opened on the page itself: closes it. It takes the focus. */
  onCancel?: () => void
  saveLabel?: string
  workingLabel?: string
  /** Failure wording for this kind of record. */
  messages?: Partial<Record<Failure['kind'], string>>
  /** A plain form inside another card instead of a card of its own. */
  plain?: boolean
  children: ReactNode
}

/** The card, the errors and the buttons around the fields of one record. */
export function RecordForm<Draft extends object>({
  form,
  cancelTo,
  onCancel,
  saveLabel = 'Save',
  workingLabel = 'Saving…',
  messages,
  plain = false,
  children,
}: RecordFormProps<Draft>) {
  const { formRef, onSubmit, general, failure, save, working } = form
  const opensHere = onCancel !== undefined

  useEffect(() => {
    // The button that opened it is gone, and the focus would be lost with it.
    if (opensHere) formRef.current?.querySelector<HTMLElement>('input, select, textarea')?.focus()
  }, [opensHere, formRef])

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      noValidate
      className={plain ? 'space-y-4' : cn(formCardClassName, 'max-w-2xl')}
    >
      <FormErrors messages={general} />
      {children}
      {failure && <FailureNotice failure={failure} onRetry={save} messages={messages} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" working={working && workingLabel}>
          {saveLabel}
        </Button>
        {cancelTo && (
          <Link to={cancelTo} replace className={buttonVariants({ variant: 'outline' })}>
            Cancel
          </Link>
        )}
        {onCancel && (
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}

/** One question of a long form, under its own heading. */
export function FormPart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-5 border-t pt-5 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="contents">
        <span className="mb-4 block text-xl font-semibold">{title}</span>
      </legend>
      {children}
    </fieldset>
  )
}

interface FieldProps<Draft extends object, Value> {
  form: RecordFormState<Draft>
  name: FieldsOf<Draft, Value>
  label: string
  hint?: string
}

/** What a field shares with its input: the value as text, and what a change does. */
function textOf<Draft extends object>(form: RecordFormState<Draft>, name: string) {
  const field = name as keyof Draft & string

  return {
    name,
    value: form.draft[field] as string,
    onChange: (event: { target: { value: string } }) =>
      form.set(field, event.target.value as Draft[typeof field]),
  }
}

type TextFieldProps<Draft extends object> = FieldProps<Draft, string> & {
  type?: 'text' | 'email' | 'tel' | 'date' | 'time' | 'datetime-local' | 'number'
  /** Limits a date input offers. The API has the last word. */
  min?: string
  max?: string
  short?: boolean
}

/** One line of text, a day or a time. The browser is never asked to remember any of it. */
export function TextField<Draft extends object>({
  form,
  name,
  label,
  hint,
  type = 'text',
  min,
  max,
  short = type !== 'text' && type !== 'email',
}: TextFieldProps<Draft>) {
  const isEmail = type === 'email'

  return (
    <FormField label={label} hint={hint} error={form.errors[name]}>
      {(control) => (
        <Input
          {...control}
          {...textOf(form, name)}
          type={type === 'number' ? 'text' : type}
          inputMode={type === 'number' ? 'numeric' : undefined}
          min={min}
          max={max}
          autoComplete="off"
          autoCapitalize={isEmail ? 'none' : undefined}
          autoCorrect="off"
          spellCheck={false}
          className={cn(short && (type === 'number' ? 'max-w-40' : 'max-w-72'))}
        />
      )}
    </FormField>
  )
}

export function TextAreaField<Draft extends object>({
  form,
  name,
  label,
  hint,
  note,
  rows = 4,
}: FieldProps<Draft, string> & { rows?: number; note?: string }) {
  return (
    <FormField label={label} hint={hint} note={note} error={form.errors[name]}>
      {(control) => (
        <Textarea
          {...control}
          {...textOf(form, name)}
          rows={rows}
          autoComplete="off"
          spellCheck={false}
        />
      )}
    </FormField>
  )
}

export interface Option {
  value: string
  label: string
}

type SelectFieldProps<Draft extends object> = FieldProps<Draft, string> & {
  /** The first line, when nothing is chosen yet. */
  placeholder?: string
  options: readonly Option[]
  /** The same options in named groups. */
  groups?: readonly { label: string; options: readonly Option[] }[]
}

export function SelectField<Draft extends object>({
  form,
  name,
  label,
  hint,
  placeholder,
  options,
  groups = [],
}: SelectFieldProps<Draft>) {
  return (
    <FormField label={label} hint={hint} error={form.errors[name]}>
      {(control) => (
        <NativeSelect {...control} {...textOf(form, name)}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
          {groups.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          ))}
        </NativeSelect>
      )}
    </FormField>
  )
}

/** One choice out of a few short ones, all of them in view. */
export function ChipsField<Draft extends object>({
  form,
  name,
  label,
  hint,
  options,
}: FieldProps<Draft, string> & { options: readonly Option[] }) {
  return (
    <FormField label={label} hint={hint} error={form.errors[name]} group>
      {(control) => (
        <ChipFilter
          {...control}
          options={options}
          value={form.draft[name] as string}
          onValueChange={(value) => form.set(name, value as Draft[typeof name])}
        />
      )}
    </FormField>
  )
}

/** Several choices out of a list. */
export function CheckListField<Draft extends object>({
  form,
  name,
  label,
  hint,
  options,
}: FieldProps<Draft, string[]> & { options: readonly Option[] }) {
  return (
    <FormField label={label} hint={hint} error={form.errors[name]} group>
      {(control) => (
        <CheckList
          {...control}
          options={options}
          values={form.draft[name] as string[]}
          onChange={(values) => form.set(name, values as Draft[typeof name])}
        />
      )}
    </FormField>
  )
}

export function FileField<Draft extends object>({
  form,
  name,
  label,
  hint,
}: FieldProps<Draft, ChosenFile | null>) {
  return (
    <FormField label={label} hint={hint} error={form.errors[name]}>
      {(control) => (
        <FilePicker
          {...control}
          file={form.draft[name] as ChosenFile | null}
          onChoose={(file) => form.set(name, file as Draft[typeof name])}
        />
      )}
    </FormField>
  )
}
