import type { Result } from '@/api/client'
import type { FinalNote } from '@/api/planned'
import { getFinalNote, saveFinalNote, updateStaffMember, type StaffMember } from '@/api/staff'
import { Loaded } from '@/components/CardSection'
import { ConfirmAction } from '@/components/ConfirmAction'
import { Notice } from '@/components/Notice'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, TextAreaField, TextField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES } from '@/features/staff/words'
import { nothing, together, useLoad, type Load } from '@/hooks/useLoad'
import { missing, useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { today } from '@/lib/days'
import { shows } from '@/lib/features'
import { nameOf } from '@/lib/people'

const NO_NOTE: Load<FinalNote> = nothing({ body: null, updatedAt: null, updatedBy: null })

/** Records someone's last day, or corrects it. The record stays, with its history. */
export function MakeInactivePage() {
  const { isAdministrator } = useSession()
  const { id, load: staff, person, backTo, goBack } = useStaffMember()
  const withNote = isAdministrator && shows('warnings')
  const note = useLoad(withNote ? getFinalNote(id) : null)
  const load = together(staff, withNote ? note : NO_NOTE)
  const inactive = person?.status === 'separated'
  // Recording the last day closes the login, and only administrators change logins (D-061).
  const needsAdministrator = person?.accountId !== null && !inactive && !isAdministrator

  return (
    <>
      <PageTop
        title={inactive ? 'Change last day' : 'Make inactive'}
        detail={person ? nameOf(person) : undefined}
      />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {([loaded, { body }]) =>
          needsAdministrator ? (
            <>
              <Notice>
                This person has a login. Making them inactive closes it, so an administrator has to
                do it. Ask one of them.
              </Notice>
              <ButtonLink to={backTo}>Go back</ButtonLink>
            </>
          ) : (
            <LastDayForm
              person={loaded}
              note={body ?? ''}
              withNote={withNote}
              backTo={backTo}
              goBack={goBack}
            />
          )
        }
      </Loaded>
    </>
  )
}

interface LastDayFormProps {
  person: StaffMember
  note: string
  withNote: boolean
  backTo: string
  goBack: () => void
}

function LastDayForm({ person, note, withNote, backTo, goBack }: LastDayFormProps) {
  const { call } = useSession()
  const inactive = person.separationDate !== null
  const form = useRecordForm({
    initial: { separationDate: person.separationDate ?? today(), body: note },
    check: (draft) => missing(draft, { separationDate: 'Enter their last day.' }),
    send: async ({ separationDate, body }): Promise<Result<unknown>> => {
      const saved = await call(updateStaffMember(person.id, { separationDate }))
      if (!saved.ok || !withNote || body === note) return saved

      return call(saveFinalNote(person.id, body))
    },
    onSaved: goBack,
  })

  return (
    <>
      <RecordForm
        form={form}
        cancelTo={backTo}
        saveLabel={inactive ? 'Save' : 'Make inactive'}
        messages={STAFF_MESSAGES}
      >
        <p>
          They stay in the staff list, marked Inactive, with everything recorded about them.
          {!inactive && ' They are no longer offered for a shift.'}
          {!inactive && person.accountId !== null && ' Their login stops working at once.'}
        </p>
        <TextField form={form} name="separationDate" type="date" label="Last day" />
        {withNote && (
          <TextAreaField
            form={form}
            name="body"
            label="Final note (optional)"
            hint="Such as why they left. Only administrators see it, and can change it later."
            rows={5}
          />
        )}
      </RecordForm>
      {inactive && (
        <ConfirmAction
          label="Make active again"
          question="Make them active again?"
          consequence="Do this only if the last day was recorded by mistake. Someone who is hired again gets a new record. Their login stays closed."
          confirmLabel="Make active"
          request={() => updateStaffMember(person.id, { separationDate: '' })}
          onDone={() => {
            goBack()
            return 'leaving'
          }}
        />
      )}
    </>
  )
}
