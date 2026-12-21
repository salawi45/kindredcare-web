import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { changeFollowUp, getFileReview, voidFileReview } from '@/api/fileReviews'
import type { FileReview, FileReviewLine } from '@/api/planned'
import { listStaff, type StaffMember } from '@/api/staff'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { Tag } from '@/components/Tag'
import { Button } from '@/components/ui/button'
import { REVIEW_MESSAGES } from '@/features/records/words'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { addDays, longDay, shortDay, today } from '@/lib/days'
import { nameOf } from '@/lib/people'
import { count } from '@/lib/words'

const REVIEWS = '/records/file-reviews'

export function FileReviewPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const review = useLoad(getFileReview(id))
  const load = together(review, useLoad(listStaff()))
  const person = review.result?.ok ? review.result.data.staffMember : null

  return (
    <>
      <PageTop title="File review" detail={person && nameOf(person)}>
        <ButtonLink to={REVIEWS}>All reviews</ButtonLink>
        {person && <ButtonLink to={`/staff/${person.id}`}>Staff member</ButtonLink>}
      </PageTop>
      <Loaded load={load} messages={REVIEW_MESSAGES}>
        {([loaded, staff]) => (
          <>
            <Details>
              <Detail label="Reviewed on">{longDay(loaded.reviewedOn)}</Detail>
              <Detail label="Reviewed by">{loaded.reviewedBy.email}</Detail>
              <Detail label="On file">
                {`${loaded.lines.length - loaded.missingCount} of ${count(loaded.lines.length, 'paper')}`}
              </Detail>
            </Details>
            <MissingCard review={loaded} staff={staff} onChanged={review.replace} />
            <OnFileCard review={loaded} />
            <ConfirmAction
              label="Remove this review"
              question="Remove this review?"
              consequence="Do this only for one entered by mistake. It is kept, and leaves every list."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              request={() => voidFileReview(id)}
              onDone={() => {
                void navigate(REVIEWS, { replace: true })
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

interface MissingCardProps {
  review: FileReview
  staff: StaffMember[]
  onChanged: (review: FileReview) => void
}

function MissingCard({ review, staff, onChanged }: MissingCardProps) {
  const [editing, setEditing] = useState<string | null>(null)
  const lines = review.lines.filter(({ onFile }) => !onFile)
  const line = lines.find(({ documentType }) => documentType.id === editing)

  return (
    <CardSection title="Missing">
      {lines.length === 0 ? (
        <CardText>Nothing was missing.</CardText>
      ) : (
        <CardRows>
          {lines.map((item) => (
            <MissingRow
              key={item.documentType.id}
              reviewId={review.id}
              line={item}
              onEdit={() => setEditing(item.documentType.id)}
              onChanged={onChanged}
            />
          ))}
        </CardRows>
      )}
      {line && (
        <CardText>
          <FollowUpForm
            // Another line starts the form again.
            key={line.documentType.id}
            reviewId={review.id}
            line={line}
            staff={staff}
            onChanged={(next) => {
              setEditing(null)
              onChanged(next)
            }}
            onCancel={() => setEditing(null)}
          />
        </CardText>
      )}
    </CardSection>
  )
}

interface MissingRowProps {
  reviewId: string
  line: FileReviewLine
  onEdit: () => void
  onChanged: (review: FileReview) => void
}

function MissingRow({ reviewId, line, onEdit, onChanged }: MissingRowProps) {
  const { documentType, followUp } = line
  const { id: typeId, name } = documentType

  return (
    <CardRow
      title={name}
      detail={followUpText(line)}
      tags={<LineTag line={line} />}
      action={
        followUp?.closedOn ? (
          <ConfirmAction
            label="Take this back"
            about={name}
            question="Take back that it came in?"
            consequence="The paper is missing again, with the same person and date."
            confirmLabel="Take it back"
            request={() => changeFollowUp(reviewId, typeId, { closedOn: null })}
            onDone={onChanged}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {followUp && (
              <ConfirmAction
                label="It came in"
                about={name}
                question="Is it in the file now?"
                consequence="The follow-up is closed with today's date."
                confirmLabel="Yes, close it"
                request={() => changeFollowUp(reviewId, typeId, { closedOn: today() })}
                onDone={onChanged}
              />
            )}
            <Button variant="outline" onClick={onEdit}>
              {followUp ? 'Change ' : 'Say who brings it '}
              <span className="sr-only">{name}</span>
            </Button>
          </div>
        )
      }
    />
  )
}

function followUpText({ followUp }: FileReviewLine): string {
  if (!followUp) return 'Nobody brings it yet'
  const { owner, dueOn, closedOn } = followUp

  return closedOn
    ? `${nameOf(owner)} · Came in ${shortDay(closedOn)}`
    : `${nameOf(owner)} brings it by ${shortDay(dueOn)}`
}

function LineTag({ line: { followUp } }: { line: FileReviewLine }) {
  if (followUp?.closedOn) return <Tag tone="done">On file</Tag>
  if (followUp && followUp.dueOn < today()) return <Tag tone="alert">Overdue</Tag>

  return <Tag tone="strong">Missing</Tag>
}

interface FollowUpFormProps extends Omit<MissingRowProps, 'onEdit'> {
  staff: StaffMember[]
  onCancel: () => void
}

function FollowUpForm({ reviewId, line, staff, onChanged, onCancel }: FollowUpFormProps) {
  const { call } = useSession()
  const { documentType, followUp } = line
  const form = useRecordForm({
    initial: {
      ownerId: followUp?.owner.id ?? '',
      dueOn: followUp?.dueOn ?? addDays(today(), 7),
    },
    check: (draft) =>
      missing(draft, { ownerId: 'Choose who brings it.', dueOn: 'Enter a date.' }),
    send: (draft) => call(changeFollowUp(reviewId, documentType.id, draft)),
    onSaved: onChanged,
  })

  return (
    <RecordForm form={form} onCancel={onCancel} plain>
      <p className="font-semibold">{documentType.name}</p>
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <SelectField
          form={form}
          name="ownerId"
          label="Who brings it"
          placeholder="Choose one"
          options={staff
            .filter(({ id, status }) => status === 'active' || id === followUp?.owner.id)
            .map((person) => ({ value: person.id, label: nameOf(person) }))}
        />
        <TextField form={form} name="dueOn" type="date" label="By when" />
      </div>
    </RecordForm>
  )
}

function OnFileCard({ review }: { review: FileReview }) {
  const lines = review.lines.filter(({ onFile }) => onFile)
  if (lines.length === 0) return null

  return (
    <CardSection title="On file">
      <CardRows>
        {lines.map(({ documentType }) => (
          <CardRow key={documentType.id} title={documentType.name} />
        ))}
      </CardRows>
    </CardSection>
  )
}
