import { useNavigate, useParams } from 'react-router'
import type { Violation } from '@/api/client'
import { listDocumentTypes } from '@/api/documents'
import { listFacilities, type Facility } from '@/api/facilities'
import type {
  CalendarPeriod,
  DocumentType,
  NewRequirement,
  Requirement,
  RequirementArea,
  RequirementRule,
  RequirementTarget,
  SourceClass,
} from '@/api/planned'
import { createRequirement, getRequirement, updateRequirement } from '@/api/requirements'
import { listEntries, type ListEntry } from '@/api/staffLists'
import { Loaded } from '@/components/CardSection'
import { PageTop } from '@/components/PageTop'
import {
  CheckListField,
  FormPart,
  RecordForm,
  SelectField,
  TextAreaField,
  TextField,
  type Option,
} from '@/components/RecordForm'
import {
  AREAS,
  ITEM_MESSAGES,
  PERIODS,
  SOURCES,
  STARTS,
  TARGETS,
} from '@/features/compliance/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm, type RecordFormState } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'

/** What the form offers to choose from. */
interface Lists {
  positions: ListEntry[]
  certificationTypes: ListEntry[]
  houses: Facility[]
  documentTypes: DocumentType[]
}

function useLists() {
  return together(
    useLoad(listEntries('positions')),
    useLoad(listEntries('certification-types')),
    useLoad(listFacilities()),
    useLoad(listDocumentTypes()),
  )
}

export function NewItemPage() {
  const lists = useLists()

  return (
    <>
      <PageTop
        title="Add item"
        detail="It starts today. Nobody owes it for the time before."
      />
      <Loaded load={lists}>
        {([positions, certificationTypes, houses, documentTypes]) => (
          <ItemForm lists={{ positions, certificationTypes, houses, documentTypes }} />
        )}
      </Loaded>
    </>
  )
}

export function EditItemPage() {
  const { id = '' } = useParams()
  const item = useLoad(getRequirement(id))
  const load = together(item, useLists())

  return (
    <>
      <PageTop
        title="Edit item"
        heading={item.result?.ok ? `Edit ${item.result.data.name}` : undefined}
        detail="What was already done stays as it was. A new timing starts today."
      />
      <Loaded load={load} messages={ITEM_MESSAGES}>
        {([loaded, [positions, certificationTypes, houses, documentTypes]]) => (
          <ItemForm
            item={loaded}
            lists={{ positions, certificationTypes, houses, documentTypes }}
          />
        )}
      </Loaded>
    </>
  )
}

const MONTHS: Option[] = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: new Date(Date.UTC(2000, index, 1)).toLocaleDateString('en-US', {
    month: 'long',
    timeZone: 'UTC',
  }),
}))

/** The timings, as one list. Only staff members have certificates that expire. */
function timings(appliesTo: string): Option[] {
  const start = STARTS[(appliesTo || 'staff') as RequirementTarget]

  return [
    ...PERIODS,
    { value: 'after_last', label: 'Again, a number of days after the last time' },
    { value: 'yearly', label: 'On the same day every year' },
    { value: 'after_start', label: `Once, a number of days after ${start}` },
    { value: 'once_on', label: 'Once, on a date' },
    ...(appliesTo === 'staff'
      ? [{ value: 'until_expiry', label: 'When a certificate expires' }]
      : []),
    ...(appliesTo === 'resident'
      ? [{ value: 'after_return', label: 'After each return from the hospital' }]
      : []),
  ]
}

function draftOf(item: Requirement | undefined) {
  const rule = item?.rule
  const text = (value: number | undefined, otherwise = '') => String(value ?? otherwise)

  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    area: (item?.area ?? '') as string,
    appliesTo: (item?.appliesTo ?? 'staff') as string,
    positionIds: item?.positions.map(({ id }) => id) ?? [],
    facilityIds: item?.facilities.map(({ id }) => id) ?? [],
    rule: (rule ? (rule.type === 'every' ? rule.period : rule.type) : '') as string,
    days: text(rule && 'days' in rule ? rule.days : undefined),
    firstDays: text(rule?.type === 'after_last' ? rule.firstDays : undefined),
    month: text(rule?.type === 'yearly' ? rule.month : undefined, '1'),
    day: text(rule?.type === 'yearly' ? rule.day : undefined),
    dueOn: rule?.type === 'once_on' ? rule.dueOn : '',
    certificationTypeId: rule?.type === 'until_expiry' ? rule.certificationTypeId : '',
    documentTypeIds: item?.documentTypes.map(({ id }) => id) ?? [],
    sourceClass: (item?.sourceClass ?? 'regulation') as string,
    citation: item?.citation ?? '',
    validatedBy: item?.validatedBy ?? '',
    validatedOn: item?.validatedOn ?? '',
  }
}

type Draft = ReturnType<typeof draftOf>

const WHOLE_NUMBER = /^\d{1,4}$/

function check(draft: Draft): Violation[] {
  const { rule } = draft
  const problems = missing(draft, {
    name: 'Enter a name.',
    description: 'Say what is asked.',
    area: 'Choose an area.',
    rule: 'Choose how often it is due.',
    ...(rule === 'once_on' && { dueOn: 'Enter the date.' }),
    ...(rule === 'until_expiry' && { certificationTypeId: 'Choose a certificate.' }),
  })
  const number = (field: 'days' | 'firstDays' | 'day', message: string) => {
    if (!WHOLE_NUMBER.test(draft[field].trim())) problems.push({ field, message })
  }
  if (['after_start', 'after_last', 'after_return'].includes(rule)) number('days', 'Enter a number of days.')
  if (rule === 'after_last') number('firstDays', 'Enter a number of days.')
  if (rule === 'yearly') number('day', 'Enter a day of the month.')

  return problems
}

function ruleOf(draft: Draft): RequirementRule {
  switch (draft.rule) {
    case 'after_start':
      return { type: 'after_start', days: Number(draft.days) }
    case 'after_last':
      return { type: 'after_last', days: Number(draft.days), firstDays: Number(draft.firstDays) }
    case 'after_return':
      return { type: 'after_return', days: Number(draft.days) }
    case 'yearly':
      return { type: 'yearly', month: Number(draft.month), day: Number(draft.day) }
    case 'once_on':
      return { type: 'once_on', dueOn: draft.dueOn }
    case 'until_expiry':
      return { type: 'until_expiry', certificationTypeId: draft.certificationTypeId }
    default:
      return { type: 'every', period: draft.rule as CalendarPeriod }
  }
}

function requirementOf(draft: Draft): NewRequirement {
  const { name, description, area, appliesTo, sourceClass } = draft

  return {
    name,
    description,
    area: area as RequirementArea,
    appliesTo: appliesTo as RequirementTarget,
    positionIds: draft.positionIds,
    facilityIds: draft.facilityIds,
    rule: ruleOf(draft),
    documentTypeIds: draft.documentTypeIds,
    sourceClass: sourceClass as SourceClass,
    citation: draft.citation || null,
    validatedBy: draft.validatedBy || null,
    validatedOn: draft.validatedOn || null,
  }
}

const USED_FOR: Record<RequirementTarget, DocumentType['usedFor']> = {
  staff: 'staff',
  resident: 'resident',
  facility: 'facility',
  shift: 'drill',
}

const asOptions = (rows: { id: string; name: string }[]) =>
  rows.map(({ id, name }) => ({ value: id, label: name }))

function ItemForm({ item, lists }: { item?: Requirement; lists: Lists }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const backTo = item ? `/compliance/items/${item.id}` : '/compliance/items'
  const form = useRecordForm({
    initial: draftOf(item),
    check,
    send: (draft) =>
      call(
        item
          ? updateRequirement(item.id, requirementOf(draft))
          : createRequirement(requirementOf(draft)),
      ),
    onSaved: ({ id }) => void navigate(`/compliance/items/${id}`, { replace: true }),
  })
  const { appliesTo, rule } = form.draft
  const target = appliesTo as RequirementTarget
  const isActive = ({ active }: { active: boolean }) => active
  const documentTypes = lists.documentTypes.filter(({ usedFor }) => usedFor === USED_FOR[target])
  const timing: RecordFormState<Draft> = {
    ...form,
    set: (name, value) => {
      form.set(name, value)
      // What only fitted the last choice goes away with it.
      if (name === 'appliesTo') {
        form.set('documentTypeIds', [])
        if (rule === 'until_expiry' || rule === 'after_return') form.set('rule', '')
      }
    },
  }

  return (
    <RecordForm form={form} cancelTo={backTo} saveLabel={item ? 'Save' : 'Add item'}>
      <FormPart title="What is asked">
        <TextField form={form} name="name" label="Name" hint="For a training, its exact name." />
        <TextAreaField form={form} name="description" label="What is asked" rows={3} />
        <SelectField
          form={form}
          name="area"
          label="Area"
          hint="Files under “Medical papers of staff” are opened by administrators only."
          placeholder="Choose one"
          options={AREAS}
        />
      </FormPart>
      <FormPart title="For whom">
        <SelectField form={timing} name="appliesTo" label="Applies to" options={TARGETS} />
        {target === 'staff' ? (
          <CheckListField
            form={form}
            name="positionIds"
            label="Only these positions"
            hint="Leave them all empty for every staff member."
            options={asOptions(lists.positions.filter(isActive))}
          />
        ) : (
          <CheckListField
            form={form}
            name="facilityIds"
            label="Only these locations"
            hint="Leave them all empty for every location."
            options={asOptions(lists.houses.filter(isActive))}
          />
        )}
      </FormPart>
      <FormPart title="When">
        <SelectField
          form={form}
          name="rule"
          label="How often it is due"
          placeholder="Choose one"
          options={timings(target)}
        />
        <TimingFields form={form} target={target} types={lists.certificationTypes} />
      </FormPart>
      <FormPart title="Proof">
        <CheckListField
          form={form}
          name="documentTypeIds"
          label="Files expected"
          hint="They are asked for on each entry. A file never marks an entry done."
          options={asOptions(documentTypes)}
        />
      </FormPart>
      <FormPart title="Where it comes from">
        <SelectField form={form} name="sourceClass" label="Comes from" options={SOURCES} />
        <TextField
          form={form}
          name="citation"
          label="Citation (optional)"
          hint="The section of the regulation, or the form."
        />
        <TextField
          form={form}
          name="validatedBy"
          label="Validated by (optional)"
          hint="Who confirmed this item. Until then it shows “Not validated yet”."
        />
        <TextField form={form} name="validatedOn" type="date" label="Validated on (optional)" />
      </FormPart>
    </RecordForm>
  )
}

interface TimingFieldsProps {
  form: RecordFormState<Draft>
  target: RequirementTarget
  types: ListEntry[]
}

/** The numbers or the date that go with the chosen timing. */
function TimingFields({ form, target, types }: TimingFieldsProps) {
  switch (form.draft.rule) {
    case 'after_start':
      return (
        <TextField form={form} name="days" type="number" label={`Days after ${STARTS[target]}`} />
      )
    case 'after_return':
      return <TextField form={form} name="days" type="number" label="Days after the return" />
    case 'after_last':
      return (
        <>
          <TextField
            form={form}
            name="days"
            type="number"
            label="Days after the last time"
            hint="365 for a year."
          />
          <TextField
            form={form}
            name="firstDays"
            type="number"
            label={`The first time, days after ${STARTS[target]}`}
          />
        </>
      )
    case 'yearly':
      return (
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField form={form} name="month" label="Month" options={MONTHS} />
          <TextField form={form} name="day" type="number" label="Day" />
        </div>
      )
    case 'once_on':
      return <TextField form={form} name="dueOn" type="date" label="Date" />
    case 'until_expiry':
      return (
        <SelectField
          form={form}
          name="certificationTypeId"
          label="Certificate"
          placeholder="Choose one"
          options={asOptions(types.filter(({ active }) => active))}
        />
      )
    default:
      return null
  }
}
