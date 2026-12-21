import { listRequirements } from '@/api/requirements'
import type { Requirement } from '@/api/planned'
import { listEntries, type ListEntry } from '@/api/staffLists'
import { CardRow, CardRows, CardSection, Loaded } from '@/components/CardSection'
import { FormField } from '@/components/FormField'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { Tag } from '@/components/Tag'
import { NativeSelect } from '@/components/ui/native-select'
import { AREAS, timingText, whoText } from '@/features/compliance/words'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { count } from '@/lib/words'

export function ItemsPage() {
  const load = together(useLoad(listRequirements()), useLoad(listEntries('positions')))

  return (
    <>
      <PageTop
        title="Compliance items"
        detail="What has to be done, for whom and how often. Each item opens its own entries."
      >
        <ButtonLink to="/compliance">Back to the month</ButtonLink>
        <ButtonLink to="/compliance/items/new" variant="default">
          Add item
        </ButtonLink>
      </PageTop>
      <Loaded load={load}>
        {([items, positions]) => <Items items={items} positions={positions} />}
      </Loaded>
    </>
  )
}

/** What is not about staff has no position, so it is chosen by what it applies to. */
const OTHERS = [
  { value: 'houses', label: 'The locations' },
  { value: 'residents', label: 'The residents' },
]

function Items({ items, positions }: { items: Requirement[]; positions: ListEntry[] }) {
  const { chosen, choose } = useChoices()
  const who = chosen('for') ?? ''
  const shown = items.filter((item) => reaches(item, who))
  const active = shown.filter((item) => item.active)
  const retired = shown.filter((item) => !item.active)

  return (
    <>
      <div className="max-w-md">
        <FormField label="For" hint="Each position has its own set.">
          {(control) => (
            <NativeSelect
              {...control}
              value={who}
              onChange={(event) => choose({ for: event.target.value })}
            >
              <option value="">Everyone, and the locations</option>
              {OTHERS.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
              <optgroup label="Staff, by position">
                {positions
                  .filter(({ active }) => active)
                  .map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
              </optgroup>
            </NativeSelect>
          )}
        </FormField>
      </div>
      <p role="status" className="text-muted-foreground">
        {count(active.length, 'item')}
      </p>
      {AREAS.map(({ value, label }) => (
        <ItemsCard key={value} title={label} items={active.filter(({ area }) => area === value)} />
      ))}
      <ItemsCard title="Retired" items={retired} />
    </>
  )
}

function ItemsCard({ title, items }: { title: string; items: Requirement[] }) {
  if (items.length === 0) return null

  return (
    <CardSection title={title}>
      <CardRows>
        {items.map((item) => (
          <CardRow
            key={item.id}
            to={`/compliance/items/${item.id}`}
            title={item.name}
            detail={
              <>
                <span className="block">{timingText(item)}</span>
                <span className="block">{whoText(item)}</span>
              </>
            }
            tags={item.validatedBy === null && <Tag>Not validated yet</Tag>}
          />
        ))}
      </CardRows>
    </CardSection>
  )
}

/** Whether an item is asked of what was chosen. An item with no position is for everyone. */
function reaches({ appliesTo, positions }: Requirement, who: string): boolean {
  if (who === '') return true
  if (who === 'houses') return appliesTo === 'facility' || appliesTo === 'shift'
  if (who === 'residents') return appliesTo === 'resident'

  return appliesTo === 'staff' && (positions.length === 0 || positions.some(({ id }) => id === who))
}
