import type { ObligationSummary } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { StateTag } from '@/components/StateTag'
import type { Load } from '@/hooks/useLoad'
import { shows } from '@/lib/features'
import { entryName, whenText } from '@/lib/obligations'

/** How many of the last ones done are shown. */
const LAST_DONE = 3

/** What one person or one resident has coming up, late first, then what was done lately. */
export function DueCard({ load }: { load: Load<ObligationSummary[]> }) {
  return (
    <CardSection title="What is due">
      <Loaded load={load} inCard>
        {(entries) => {
          const open = entries.filter(({ doneOn }) => doneOn === null)
          const done = entries.filter(({ doneOn }) => doneOn !== null).reverse().slice(0, LAST_DONE)
          if (entries.length === 0) return <CardText>Nothing in the next 60 days.</CardText>

          return (
            <CardRows>
              {[...open, ...done].map((entry) => (
                <CardRow
                  key={entry.id}
                  to={shows('compliance') ? `/compliance/entries/${entry.id}` : undefined}
                  title={entryName(entry)}
                  detail={whenText(entry)}
                  tags={<StateTag state={entry.state} />}
                />
              ))}
            </CardRows>
          )
        }}
      </Loaded>
    </CardSection>
  )
}
