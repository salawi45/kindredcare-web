import { useState } from 'react'
import type { Failure } from '@/api/client'
import { createEvidenceExport, getEvidenceContent, listEvidenceFiles } from '@/api/evidence'
import { listFacilities, type Facility } from '@/api/facilities'
import type { EvidenceFile, EvidenceRequest, EvidenceScope, Requirement } from '@/api/planned'
import { listRequirements } from '@/api/requirements'
import { listResidents, type ResidentSummary } from '@/api/residents'
import { listStaff, type StaffMember } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { FailureNotice } from '@/components/FailureNotice'
import { FormField } from '@/components/FormField'
import { Notice } from '@/components/Notice'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { Button } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { ChipFilter } from '@/components/ui/chip-filter'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { useSubmit } from '@/hooks/useSubmit'
import { addMonths, isDay, shortDay, type Day } from '@/lib/days'
import { todayAt } from '@/lib/houses'
import { nameOf } from '@/lib/people'
import { cn } from '@/lib/utils'
import { count } from '@/lib/words'

/** What an inspector asked for, gathered by an administrator (D-034). */
export function InspectorPackPage() {
  const load = together(
    useLoad(listFacilities()),
    useLoad(listStaff()),
    useLoad(listResidents()),
    useLoad(listRequirements()),
  )

  return (
    <>
      <PageTop
        title="Inspector pack"
        detail="Inspectors don't sign in. You choose the files and hand them over."
      >
        <ButtonLink to="/records">Records</ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {([houses, staff, residents, items]) => (
          <Pack houses={houses} staff={staff} residents={residents} items={items} />
        )}
      </Loaded>
    </>
  )
}

interface PackProps {
  houses: Facility[]
  staff: StaffMember[]
  residents: ResidentSummary[]
  items: Requirement[]
}

const KINDS = [
  { value: 'house', label: 'A location' },
  { value: 'person', label: 'A person' },
  { value: 'item', label: 'An item' },
] as const

type Kind = (typeof KINDS)[number]['value']

/** Which list each kind of thing is chosen from. */
const SCOPES: Record<Kind, EvidenceScope[]> = {
  house: ['facility'],
  person: ['staff', 'resident'],
  item: ['requirement'],
}

/** What is chosen stays in the address, so Back from a file returns to the same list. */
function Pack({ houses, staff, residents, items }: PackProps) {
  const today = todayAt(houses)
  const { chosen, choose } = useChoices()
  const kind = KINDS.find(({ value }) => value === chosen('about'))?.value ?? 'house'
  const from = chosen('from') ?? addMonths(today, -12)
  const to = chosen('to') ?? today
  const id = chosen('id')
  const scope = SCOPES[kind].find((value) => value === chosen('list'))
  const valid = id !== null && scope !== undefined && isDay(from) && isDay(to) && from <= to

  const option = (value: EvidenceScope, row: { id: string }, label: string) => (
    <option key={row.id} value={`${value} ${row.id}`}>
      {label}
    </option>
  )

  return (
    <>
      <div className={cn(cardClassName, 'max-w-2xl space-y-5 p-5 sm:p-6')}>
        <FormField label="What it is about" group>
          {(control) => (
            <ChipFilter
              {...control}
              options={KINDS}
              value={kind}
              onValueChange={(next) => choose({ about: next, list: null, id: null })}
            />
          )}
        </FormField>
        <FormField label={{ house: 'Location', person: 'Person', item: 'Item' }[kind]}>
          {(control) => (
            <NativeSelect
              {...control}
              value={scope && id ? `${scope} ${id}` : ''}
              onChange={(event) => {
                const [list = null, choice = null] = event.target.value.split(' ')
                choose({ list, id: choice })
              }}
            >
              <option value="">Choose one</option>
              {kind === 'house' && houses.map((house) => option('facility', house, house.name))}
              {kind === 'item' && items.map((item) => option('requirement', item, item.name))}
              {kind === 'person' && (
                <>
                  <optgroup label="Staff">
                    {staff.map((person) => option('staff', person, nameOf(person)))}
                  </optgroup>
                  <optgroup label="Residents">
                    {residents.map((person) => option('resident', person, nameOf(person)))}
                  </optgroup>
                </>
              )}
            </NativeSelect>
          )}
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          <DayField label="From" value={from} onChange={(day) => choose({ from: day })} />
          <DayField
            label="To"
            value={to}
            onChange={(day) => choose({ to: day })}
            error={isDay(from) && isDay(to) && to < from ? 'This is before the first day.' : undefined}
          />
        </div>
      </div>
      {valid && <Files key={`${id} ${from} ${to}`} request={{ scope, id, from, to }} />}
    </>
  )
}

interface DayFieldProps {
  label: string
  value: Day
  onChange: (day: Day) => void
  error?: string
}

function DayField({ label, value, onChange, error }: DayFieldProps) {
  return (
    <FormField label={label} error={error}>
      {(control) => (
        <Input
          {...control}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </FormField>
  )
}

/** How many rows show before "Show all". */
const FIRST = 30

function Files({ request }: { request: EvidenceRequest }) {
  const load = useLoad(listEvidenceFiles(request))
  const [all, setAll] = useState(false)

  return (
    <Loaded load={load}>
      {(files) => (
        <>
          <p role="status" className="text-xl font-semibold">
            {files.length === 0
              ? 'No file for these dates.'
              : `${count(files.length, 'file')} would go in`}
          </p>
          {files.length > 0 && (
            <>
              <DownloadPack request={request} />
              <RowList>
                {(all ? files : files.slice(0, FIRST)).map(({ document, about }) => (
                  <li key={document.id}>
                    <RowLink
                      to={`/files/${document.id}`}
                      title={document.type.name}
                      detail={`${about} · ${dayText(document)}`}
                    />
                  </li>
                ))}
              </RowList>
              {!all && files.length > FIRST && (
                <Button variant="outline" onClick={() => setAll(true)}>
                  {`Show all ${files.length}`}
                </Button>
              )}
            </>
          )}
        </>
      )}
    </Loaded>
  )
}

function dayText({ documentDate, uploadedAt }: EvidenceFile['document']): string {
  return documentDate ? `Dated ${shortDay(documentDate)}` : `Added ${shortDay(uploadedAt.slice(0, 10))}`
}

function DownloadPack({ request }: { request: EvidenceRequest }) {
  const { call } = useSession()
  const [working, submit] = useSubmit()
  const [failure, setFailure] = useState<Failure | null>(null)
  const [ready, setReady] = useState(false)

  function download() {
    setFailure(null)
    setReady(false)
    void submit(
      async () => {
        const made = await call(createEvidenceExport(request))

        return made.ok ? call(getEvidenceContent(made.data.id)) : made
      },
      (result) => {
        if (!result.ok) {
          setFailure(result.failure)
          return
        }
        save(result.data)
        setReady(true)
      },
    )
  }

  return (
    <div className="space-y-3">
      <Button working={working && 'Preparing…'} onClick={download}>
        Download the pack
      </Button>
      {failure && <FailureNotice failure={failure} onRetry={download} />}
      {ready && (
        <Notice>
          The pack is downloaded, with an index. KindredCare removes its own copy after 24 hours.
        </Notice>
      )}
    </div>
  )
}

/** Hands a file to the device. Its name says nothing about anyone. */
function save(bytes: Blob) {
  const address = URL.createObjectURL(bytes)
  const link = document.createElement('a')
  link.href = address
  link.download = 'inspector-pack.pdf'
  link.click()
  URL.revokeObjectURL(address)
}
