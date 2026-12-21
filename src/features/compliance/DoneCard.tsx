import { completeObligation, voidCompletion } from '@/api/obligations'
import type { CompletionVoidReason, Obligation } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { ButtonLink } from '@/components/PageTop'
import { RecordForm, TextField } from '@/components/RecordForm'
import { labelOf, VOID_REASONS } from '@/features/compliance/words'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { longDate, momentText, shortDay } from '@/lib/days'

interface DoneCardProps {
  entry: Obligation
  today: string
  onChanged: (entry: Obligation) => void
}

/** Done means a person said so, and which day it was done (D-047). */
export function DoneCard({ entry, today, onChanged }: DoneCardProps) {
  const { completion, doneOn, voidedCompletions, requirement, subject } = entry
  const byCertificate = requirement.rule.type === 'until_expiry'

  return (
    <CardSection
      title={
        doneOn ? `Done on ${longDate(doneOn)}` : byCertificate ? 'How it gets done' : 'Mark it done'
      }
    >
      {byCertificate ? (
        <CardText>
          <p>
            {doneOn
              ? 'A newer certificate is on the staff record.'
              : 'This follows the certificate on the staff record. When the new one is there, this is done.'}
          </p>
          {subject.staffMember && (
            <ButtonLink to={`/staff/${subject.staffMember.id}`}>Open the staff record</ButtonLink>
          )}
        </CardText>
      ) : completion ? (
        <CardText>
          <p className="wrap-anywhere">
            {`Marked by ${completion.markedBy.email}, ${momentText(completion.markedAt)}.`}
          </p>
          {entry.documents.length === 0 && !entry.provenBy && (
            <p className="text-muted-foreground">No file attached.</p>
          )}
          <ConfirmAction
            label="Take this back"
            question="Take back that it is done?"
            consequence="The item is open again. What was marked is kept below, with the reason."
            confirmLabel="Take it back"
            reasons={VOID_REASONS}
            request={(reason) =>
              voidCompletion(entry.id, completion.id, reason as CompletionVoidReason)
            }
            onDone={(next) => {
              onChanged(next)
              return 'leaving'
            }}
          />
        </CardText>
      ) : (
        <CardText>
          <DoneForm entry={entry} today={today} onChanged={onChanged} />
        </CardText>
      )}
      {voidedCompletions.length > 0 && (
        <CardRows>
          {voidedCompletions.map((voided) => (
            <CardRow
              key={voided.id}
              title={`Taken back: done on ${shortDay(voided.doneOn)}`}
              detail={`${labelOf(VOID_REASONS, voided.voidReason)}. ${voided.voidedBy.email}, ${momentText(voided.voidedAt)}`}
            />
          ))}
        </CardRows>
      )}
    </CardSection>
  )
}

function DoneForm({ entry, today, onChanged }: DoneCardProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { doneOn: today },
    check: (draft) => missing(draft, { doneOn: 'Enter the day it was done.' }),
    send: ({ doneOn }) => call(completeObligation(entry.id, doneOn)),
    onSaved: onChanged,
  })
  const withoutFile = entry.documents.length === 0 && !entry.provenBy

  return (
    <RecordForm form={form} saveLabel="Mark as done" plain>
      <TextField
        form={form}
        name="doneOn"
        type="date"
        max={today}
        label="Day it was done"
        hint={
          withoutFile
            ? 'No file is attached yet. You can still mark it done.'
            : 'The day on the paper, not today, if they differ.'
        }
      />
    </RecordForm>
  )
}
