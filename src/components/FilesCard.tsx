import type { StoredDocument } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import type { Load } from '@/hooks/useLoad'
import { shortDay } from '@/lib/days'
import { fileSize } from '@/lib/words'

interface FilesCardProps {
  load: Load<StoredDocument[]>
  /** The page that adds one. Without it, the files can only be read. */
  addTo?: string
}

/** The files of a person. Opening one is its own page, because every opening is recorded. */
export function FilesCard({ load, addTo }: FilesCardProps) {
  return (
    <CardSection
      title="Files"
      action={addTo !== undefined && <ButtonLink to={addTo}>Add file</ButtonLink>}
    >
      <Loaded load={load} inCard>
        {(files) =>
          files.length === 0 ? (
            <CardText>No files yet.</CardText>
          ) : (
            <CardRows>
              {files.map((file) => (
                <FileRow key={file.id} file={file} />
              ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}

export function FileRow({ file }: { file: StoredDocument }) {
  return <CardRow to={`/files/${file.id}`} title={file.type.name} detail={describe(file)} />
}

function describe({ originalName, size, documentDate, uploadedAt }: StoredDocument): string {
  const date = documentDate
    ? `Dated ${shortDay(documentDate)}`
    : `Added ${shortDay(uploadedAt.slice(0, 10))}`

  return `${date} · ${originalName}, ${fileSize(size)}`
}
