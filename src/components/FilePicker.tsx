import { PaperclipIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { ACCEPTED_FILES, type ChosenFile } from '@/lib/files'
import { cn } from '@/lib/utils'
import { fileSize } from '@/lib/words'

interface FilePickerProps extends Omit<ComponentProps<'input'>, 'type' | 'value' | 'onChange'> {
  file: ChosenFile | null
  onChoose: (file: ChosenFile | null) => void
}

/** Chooses one file. The whole control opens the device's own file window. */
export function FilePicker({ file, onChoose, className, ...control }: FilePickerProps) {
  return (
    <div className="relative">
      <input
        {...control}
        type="file"
        accept={ACCEPTED_FILES}
        onChange={(event) => {
          const chosen = event.target.files?.[0]
          // Closing the window without choosing keeps the file chosen before.
          if (chosen) onChoose(chosen)
        }}
        className="peer absolute inset-0 z-10 size-full cursor-default opacity-0"
      />
      <span
        aria-hidden
        className={cn(
          'flex min-h-touch items-center gap-3 rounded-lg border border-dashed border-input bg-card px-4 py-2 peer-hover:bg-muted peer-focus-visible:outline-3 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ring peer-aria-invalid:border-destructive',
          className,
        )}
      >
        <PaperclipIcon className="size-5 shrink-0 text-muted-foreground" />
        {file ? (
          <span className="min-w-0 wrap-anywhere">
            <span className="font-semibold">{file.name}</span>{' '}
            <span className="text-muted-foreground">({fileSize(file.size)})</span>
          </span>
        ) : (
          <span className="text-muted-foreground">Choose a file</span>
        )}
      </span>
    </div>
  )
}
