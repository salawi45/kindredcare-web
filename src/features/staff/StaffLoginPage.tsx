import { listStaff, updateStaffMember, type StaffMember } from '@/api/staff'
import { listUsers, type User } from '@/api/users'
import { Loaded } from '@/components/CardSection'
import { ButtonLink, PageTop } from '@/components/PageTop'
import { RecordForm, SelectField } from '@/components/RecordForm'
import { useStaffMember } from '@/features/staff/useStaffMember'
import { STAFF_MESSAGES } from '@/features/staff/words'
import { together, useLoad } from '@/hooks/useLoad'
import { useRecordForm } from '@/hooks/useRecordForm'
import { useSession } from '@/hooks/useSession'
import { nameOf } from '@/lib/people'
import { ROLE_LABELS } from '@/lib/roles'

/** Which login a staff member signs in with. Only administrators change it (D-061). */
export function StaffLoginPage() {
  const { load: staff, person, backTo, goBack } = useStaffMember()
  const load = together(staff, useLoad(listUsers()), useLoad(listStaff()))

  return (
    <>
      <PageTop title="Login" detail={person ? nameOf(person) : undefined} />
      <Loaded load={load} messages={STAFF_MESSAGES}>
        {([loaded, users, everyone]) =>
          loaded.status === 'separated' && loaded.accountId === null ? (
            <>
              <p>Someone who has left can't be given a login.</p>
              <ButtonLink to={backTo}>Go back</ButtonLink>
            </>
          ) : (
            <LoginForm
              person={loaded}
              offered={offeredLogins(loaded, users, everyone)}
              backTo={backTo}
              goBack={goBack}
            />
          )
        }
      </Loaded>
    </>
  )
}

/**
 * The logins nobody else is linked to, and theirs. Someone who has left keeps only theirs,
 * to take it away.
 */
function offeredLogins(person: StaffMember, users: User[], everyone: StaffMember[]): User[] {
  const taken = new Set(
    everyone.flatMap(({ id, accountId }) => (id !== person.id && accountId ? [accountId] : [])),
  )

  return users
    .filter(({ id }) =>
      person.status === 'separated' ? id === person.accountId : !taken.has(id),
    )
    .sort((a, b) => a.email.localeCompare(b.email))
}

interface LoginFormProps {
  person: StaffMember
  offered: User[]
  backTo: string
  goBack: () => void
}

function LoginForm({ person, offered, backTo, goBack }: LoginFormProps) {
  const { call } = useSession()
  const form = useRecordForm({
    initial: { accountId: person.accountId ?? '' },
    // A blank value takes the login away.
    send: ({ accountId }) => call(updateStaffMember(person.id, { accountId })),
    onSaved: goBack,
  })

  return (
    <RecordForm form={form} cancelTo={backTo} messages={STAFF_MESSAGES}>
      <SelectField
        form={form}
        name="accountId"
        label="Login"
        hint="A login linked to someone else isn't listed. Take it away from their record first."
        placeholder="No login"
        options={offered.map(({ id, email, role, active }) => ({
          value: id,
          label: [email, ROLE_LABELS[role], ...(active ? [] : ['Deactivated'])].join(' · '),
        }))}
      />
      {person.accountId !== null && person.status === 'active' && (
        <p>
          When someone leaves, use Make inactive instead of taking the login away here: it
          records their last day and closes the login at once.
        </p>
      )}
    </RecordForm>
  )
}
