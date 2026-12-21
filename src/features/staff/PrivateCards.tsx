import { voidWarning } from '@/api/staff'
import type { FinalNote, StaffWarning } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { ButtonLink } from '@/components/PageTop'
import { labelOf, WARNING_KINDS } from '@/features/staff/words'
import type { Load } from '@/hooks/useLoad'
import { momentText, shortDay } from '@/lib/days'

/** For administrators only (D-068). An agent's page doesn't have these cards at all. */

interface WarningsCardProps {
  staffId: string
  load: Load<StaffWarning[]>
  onChanged: (warnings: StaffWarning[]) => void
}

export function WarningsCard({ staffId, load, onChanged }: WarningsCardProps) {
  return (
    <CardSection
      title="Warnings and probation"
      action={<ButtonLink to={`/staff/${staffId}/warnings/new`}>Add warning</ButtonLink>}
    >
      <CardText>
        <p className="text-muted-foreground">Only administrators see this.</p>
      </CardText>
      <Loaded load={load} inCard>
        {(warnings) =>
          warnings.length === 0 ? (
            <CardText>None recorded.</CardText>
          ) : (
            <CardRows>
              {warnings.map(({ id, kind, givenOn, document }) => (
                <CardRow
                  key={id}
                  title={labelOf(WARNING_KINDS, kind)}
                  detail={shortDay(givenOn)}
                  action={
                    <span className="flex flex-wrap gap-3">
                      {document && <ButtonLink to={`/files/${document.id}`}>Open file</ButtonLink>}
                      <ConfirmAction
                        label="Remove"
                        about={`the entry of ${shortDay(givenOn)}`}
                        question="Remove this entry?"
                        consequence="Do this only for something entered by mistake. It is kept in the history."
                        workingLabel="Removing…"
                        destructive
                        request={() => voidWarning(staffId, id)}
                        onDone={(left) => {
                          onChanged(left)
                          return 'leaving'
                        }}
                      />
                    </span>
                  }
                />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}

interface FinalNoteCardProps {
  staffId: string
  load: Load<FinalNote>
}

export function FinalNoteCard({ staffId, load }: FinalNoteCardProps) {
  const written = load.result?.ok && load.result.data.body !== null

  return (
    <CardSection
      title="Final note"
      action={
        <ButtonLink to={`/staff/${staffId}/final-note`} about="final note">
          {written ? 'Edit' : 'Write'}
        </ButtonLink>
      }
    >
      <Loaded load={load} inCard>
        {({ body, updatedAt, updatedBy }) => (
          <CardText>
            <p className="text-muted-foreground">Only administrators see this.</p>
            <p className="wrap-anywhere whitespace-pre-line">{body ?? 'Not written yet.'}</p>
            {updatedAt && updatedBy && (
              <p className="text-[0.9rem] text-muted-foreground wrap-anywhere">
                {`${updatedBy.email}, ${momentText(updatedAt)}`}
              </p>
            )}
          </CardText>
        )}
      </Loaded>
    </CardSection>
  )
}
