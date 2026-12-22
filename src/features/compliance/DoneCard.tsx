import { completeObligation, voidCompletion } from '@/api/obligations'
import type { CertificateOnRecord, CompletionVoidReason, Obligation } from '@/api/planned'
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

/**
 * Done means a person said so, and which day it was done (D-047). For an item about a
 * certificate too, and only once a newer one is on the staff record (D-069).
 */
export function DoneCard({ entry, today, onChanged }: DoneCardProps) {
  const { completion, doneOn, voidedCompletions, requirement, subject, newerCertificate } = entry
  const waitsForCertificate =
    requirement.rule.type === 'until_expiry' && newerCertificate === null && !completion

  return (
    <CardSection
      title={
        doneOn
          ? `Done on ${longDate(doneOn)}`
          : waitsForCertificate
            ? 'How it gets done'
            : 'Mark it done'
      }
    >
      {waitsForCertificate ? (
        <CardText>
          <p>
            This follows the certificate on the staff record. Once a newer one is recorded
            there, it can be marked done here.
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
          {newerCertificate && (
            <p>{`A newer certificate is on the staff record: ${newerText(newerCertificate)}.`}</p>
          )}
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

/** "CPR, effective Jan 12, 2027", or without a date when none was recorded. */
function newerText({ type, issuedOn }: CertificateOnRecord): string {
  return issuedOn ? `${type.name}, effective ${shortDay(issuedOn)}` : type.name
}

function DoneForm({ entry, today, onChanged }: DoneCardProps) {
  const { call } = useSession()
  // For a certificate, the day starts on the newer one's effective date.
  const effective = entry.newerCertificate?.issuedOn
  const form = useRecordForm({
    initial: { doneOn: effective && effective < today ? effective : today },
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
