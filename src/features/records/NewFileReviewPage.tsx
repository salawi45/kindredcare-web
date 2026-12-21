import { useNavigate } from 'react-router'
import { listDocuments, listDocumentTypes } from '@/api/documents'
import { createFileReview } from '@/api/fileReviews'
import type { DocumentType, StoredDocument } from '@/api/planned'
import { listStaff } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { FormField } from '@/components/FormField'
import { PageTop } from '@/components/PageTop'
import { CheckListField, RecordForm, TextField } from '@/components/RecordForm'
import { cardClassName } from '@/components/ui/card'
import { NativeSelect } from '@/components/ui/native-select'
import { useChoices } from '@/hooks/useChoices'
import { together, useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { today } from '@/lib/days'
import { nameOf } from '@/lib/people'
import { cn } from '@/lib/utils'

export function NewFileReviewPage() {
  const staff = useLoad(listStaff())
  const { chosen, choose } = useChoices()
  const id = chosen('person')

  return (
    <>
      <PageTop
        title="Review a file"
        detail="Medical papers are not in this list. Administrators follow them under Compliance."
      />
      <Loaded load={staff}>
        {(people) => (
          <div className={cn(cardClassName, 'max-w-2xl p-5 sm:p-6')}>
            <FormField label="Whose file">
              {(control) => (
                <NativeSelect
                  {...control}
                  value={id ?? ''}
                  onChange={(event) => choose({ person: event.target.value })}
                >
                  <option value="">Choose one</option>
                  {people
                    .filter((person) => person.status === 'active' || person.id === id)
                    .map((person) => (
                      <option key={person.id} value={person.id}>
                        {nameOf(person)}
                      </option>
                    ))}
                </NativeSelect>
              )}
            </FormField>
          </div>
        )}
      </Loaded>
      {id && <PersonFile key={id} staffId={id} />}
    </>
  )
}

function PersonFile({ staffId }: { staffId: string }) {
  const load = together(
    useLoad(listDocumentTypes()),
    useLoad(listDocuments('staff-members', staffId)),
  )

  return (
    <Loaded load={load}>
      {([types, files]) => (
        <ReviewForm
          staffId={staffId}
          types={types.filter(
            ({ usedFor, accessClass }) => usedFor === 'staff' && accessClass === 'staff_file',
          )}
          files={files}
        />
      )}
    </Loaded>
  )
}

interface ReviewFormProps {
  staffId: string
  types: DocumentType[]
  files: StoredDocument[]
}

function ReviewForm({ staffId, types, files }: ReviewFormProps) {
  const { call } = useSession()
  const navigate = useNavigate()
  const form = useRecordForm({
    initial: {
      reviewedOn: today(),
      onFileTypeIds: types
        .filter(({ id }) => files.some(({ type }) => type.id === id))
        .map(({ id }) => id),
    },
    check: (draft) => missing(draft, { reviewedOn: 'Enter a date.' }),
    send: (draft) => call(createFileReview({ staffMemberId: staffId, ...draft })),
    onSaved: ({ id }) => void navigate(`/records/file-reviews/${id}`, { replace: true }),
  })

  return (
    <RecordForm form={form} cancelTo="/records/file-reviews">
      <TextField form={form} name="reviewedOn" type="date" max={today()} label="Reviewed on" />
      <CheckListField
        form={form}
        name="onFileTypeIds"
        label="What is on file"
        hint="What is not checked is missing. Papers already uploaded here are checked."
        options={types.map(({ id, name }) => ({ value: id, label: name }))}
      />
    </RecordForm>
  )
}
