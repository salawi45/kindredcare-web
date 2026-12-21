import { useNavigate } from 'react-router'
import { describeFile, listDocumentTypes } from '@/api/documents'
import type { ApiRequest } from '@/api/client'
import type { DocumentType, NewDocument, StoredDocument } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { FileField, RecordForm, SelectField, TextField } from '@/components/RecordForm'
import { useLoad } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { FILE_HINT, type ChosenFile, type TypeGroup } from '@/lib/files'

interface NewFileFormProps {
  /** Which types of document can be added here, in named groups. */
  offer: (types: DocumentType[]) => TypeGroup[]
  /** Starts with the first type chosen, when there is one that is asked for. */
  firstChosen?: boolean
  request: (document: NewDocument) => ApiRequest<StoredDocument>
  backTo: string
}

/** Adds one file to a record: what it is, the file, and the date on the paper. */
export function NewFileForm(props: NewFileFormProps) {
  const types = useLoad(listDocumentTypes())

  return <Loaded load={types}>{(loaded) => <FileForm {...props} types={loaded} />}</Loaded>
}

function FileForm({
  offer,
  firstChosen = false,
  types,
  request,
  backTo,
}: NewFileFormProps & { types: DocumentType[] }) {
  const { call } = useSession()
  const navigate = useNavigate()
  const offered = offer(types)
    .filter((group) => group.types.length > 0)
    .map((group) => ({
      label: group.label,
      options: group.types.map(({ id, name }) => ({ value: id, label: name })),
    }))
  const [only] = offered
  const form = useRecordForm({
    initial: {
      documentTypeId: (firstChosen && only?.options[0].value) || '',
      file: null as ChosenFile | null,
      documentDate: '',
    },
    check: (draft) =>
      missing(draft, {
        documentTypeId: 'Choose what the file is.',
        file: 'Choose a file.',
      }),
    send: ({ documentTypeId, file, documentDate }) =>
      call(request(describeFile(file!, documentTypeId, documentDate))),
    onSaved: () => void navigate(backTo, { replace: true }),
  })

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
