import { useParams } from 'react-router'
import { addObligationDocument, getObligation } from '@/api/obligations'
import type { DocumentType, Obligation } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { NewFileForm } from '@/components/NewFileForm'
import { Notice } from '@/components/Notice'
import { PageTop } from '@/components/PageTop'
import { ENTRY_MESSAGES } from '@/features/compliance/words'
import { useLoad } from '@/hooks/useLoad'
import type { TypeGroup } from '@/lib/files'
import { entryName, subjectName } from '@/lib/obligations'

export function NewEntryFilePage() {
  const { id = '' } = useParams()
  const load = useLoad(getObligation(id))
  const entry = load.result?.ok ? load.result.data : null

  return (
    <>
      <PageTop
        title="Add file"
        detail={entry && `${entryName(entry)}, for ${subjectName(entry)}`}
      />
      <Loaded load={load} messages={ENTRY_MESSAGES}>
        {(loaded) =>
          loaded.restricted ? (
            <Notice>Only administrators add the files of this item.</Notice>
          ) : (
            <NewFileForm
              offer={(types) => offered(types, loaded)}
              firstChosen={loaded.requirement.documentTypes.length > 0}
              request={(document) => addObligationDocument(id, document)}
              backTo={`/compliance/entries/${id}`}
            />
          )
        }
      </Loaded>
    </>
  )
}

/** What the item asks for first, then everything else of the same kind of record. */
function offered(types: DocumentType[], { requirement, subject }: Obligation): TypeGroup[] {
  const { staffMember, resident, shift } = subject
  const usedFor = staffMember ? 'staff' : resident ? 'resident' : shift ? 'drill' : 'facility'
  const asked = types.filter(({ id }) => requirement.documentTypes.some((type) => type.id === id))

  return [
    { label: 'What this item asks for', types: asked },
    {
      label: 'Something else',
      types: types.filter((type) => type.usedFor === usedFor && !asked.includes(type)),
    },
  ]
}
