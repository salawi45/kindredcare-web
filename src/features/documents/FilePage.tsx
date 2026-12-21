import { useEffect, useRef } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { getDocument, getDocumentContent, voidDocument } from '@/api/documents'
import type { StoredDocument } from '@/api/planned'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Detail, Details } from '@/components/Details'
import { PageTop } from '@/components/PageTop'
import { Button, buttonVariants } from '@/components/ui/button'
import { cardClassName } from '@/components/ui/card'
import { useLoad } from '@/hooks/useLoad'
import { momentText, shortDay } from '@/lib/days'
import { cn } from '@/lib/utils'
import { fileSize } from '@/lib/words'

const MESSAGES = { 'not-found': 'This file was not found.' }

/** Why a file can be taken off the lists. The reasons are fixed, so none holds a detail. */
const VOID_REASONS = [
  { value: 'wrong_file', label: 'The wrong file was added' },
  { value: 'wrong_record', label: 'It belongs somewhere else' },
  { value: 'duplicate', label: 'It is here twice' },
]

/** One file: what it is and what is in it. */
export function FilePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const canGoBack = useLocation().key !== 'default'
  const file = useLoad(getDocument(id))
  const content = useLoad(getDocumentContent(id))

  return (
    <>
      <PageTop title="File" heading={file.result?.ok ? file.result.data.type.name : undefined}>
        {canGoBack && (
          <Button variant="outline" onClick={() => void navigate(-1)}>
            Back
          </Button>
        )}
      </PageTop>
      <Loaded load={file} messages={MESSAGES}>
        {(loaded) => (
          <>
            <FileDetails file={loaded} />
            <Loaded load={content}>{(bytes) => <FileContent bytes={bytes} file={loaded} />}</Loaded>
            <ConfirmAction
              label="Remove this file"
              question="Remove this file?"
              consequence="It leaves every list. It is kept, so what was recorded with it stays true."
              confirmLabel="Remove"
              workingLabel="Removing…"
              destructive
              reasons={VOID_REASONS}
              request={(reason) => voidDocument(id, reason)}
              onDone={() => {
                void (canGoBack ? navigate(-1) : navigate('/', { replace: true }))
                return 'leaving'
              }}
            />
          </>
        )}
      </Loaded>
    </>
  )
}

function FileDetails({ file }: { file: StoredDocument }) {
  return (
    <Details>
      <Detail label="File">{`${file.originalName}, ${fileSize(file.size)}`}</Detail>
      <Detail label="Date on the paper">
        {file.documentDate ? shortDay(file.documentDate) : 'None recorded'}
      </Detail>
      <Detail label="Added">{`${momentText(file.uploadedAt)}, by ${file.uploadedBy.email}`}</Detail>
    </Details>
  )
}

/** A picture is shown. Anything else is offered to open on the device. */
function FileContent({ bytes, file }: { bytes: Blob; file: StoredDocument }) {
  const image = useRef<HTMLImageElement>(null)
  const link = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const address = URL.createObjectURL(bytes)
    if (image.current) image.current.src = address
    if (link.current) link.current.href = address

    // Nothing of the file stays in the browser once the page is gone.
    return () => URL.revokeObjectURL(address)
  }, [bytes])

  return bytes.type.startsWith('image/') ? (
    <img
      ref={image}
      alt={`${file.type.name}, page 1`}
      className={cn(cardClassName, 'w-full max-w-2xl')}
    />
  ) : (
    <a ref={link} download={file.originalName} className={buttonVariants()}>
      Open the file
    </a>
  )
}
