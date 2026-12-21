import { useNavigate } from 'react-router'
import { describeFile, listDocumentTypes } from '@/api/documents'
import type { ApiRequest } from '@/api/client'
import type { AccessClass, DocumentType, NewDocument, StoredDocument } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { FileField, RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { FILE_HINT, type ChosenFile } from '@/lib/files'

interface NewFileFormProps {
  usedFor: DocumentType['usedFor']
  /** Which types of document are offered, in named groups. */
  groups: { label: string; accessClass: AccessClass }[]
  request: (document: NewDocument) => ApiRequest<StoredDocument>
  backTo: string
}

/** Adds one file to a record: what it is, the file, and the date on the paper. */
export function NewFileForm(props: NewFileFormProps) {
  const types = useLoad(listDocumentTypes())

  return <Loaded load={types}>{(loaded) => <FileForm {...props} types={loaded} />}</Loaded>
}

function FileForm({
  usedFor,
  groups,
  types,
  request,
  backTo,
}: NewFileFormProps & { types: DocumentType[] }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const form = useRecordForm({
    initial: { documentTypeId: '', file: null as ChosenFile | null, documentDate: '' },
    check: (draft) =>
      missing(draft, {
        documentTypeId: 'Choose what the file is.',
        file: 'Choose a file.',
      }),
    send: ({ documentTypeId, file, documentDate }) =>
      call(request(describeFile(file!, documentTypeId, documentDate))),
    onSaved: () => void navigate(backTo, { replace: true }),
  })
  const offered = groups
    .map(({ label, accessClass }) => ({
      label,
      options: types
        .filter((type) => type.usedFor === usedFor && type.accessClass === accessClass)
        .map(({ id, name }) => ({ value: id, label: name })),
    }))
    .filter(({ options }) => options.length > 0)
  const [only] = offered

  return (
    <RecordForm form={form} cancelTo={backTo} saveLabel="Add file" workingLabel="Adding…">
      <SelectField
        form={form}
        name="documentTypeId"
        label="What it is"
        placeholder="Choose one"
        options={offered.length === 1 ? only.options : []}
        groups={offered.length > 1 ? offered : []}
      />
      <FileField form={form} name="file" label="File" hint={FILE_HINT} />
      <TextField
        form={form}
        name="documentDate"
        type="date"
        label="Date on the paper (optional)"
      />
    </RecordForm>
  )
}
