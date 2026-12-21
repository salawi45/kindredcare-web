import type { Facility } from '@/api/facilities'
import type { LicenseSummary } from '@/api/planned'
import { CardRow, CardRows, CardSection, CardText, Loaded } from '@/components/CardSection'
import { ButtonLink } from '@/components/PageTop'
import { LicenseTag } from '@/features/facilities/licenses/LicenseTag'
import { licenseText } from '@/features/facilities/licenses/words'
import type { Load } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { todayAt } from '@/lib/houses'

interface LicensesCardProps {
  facility: Facility
  load: Load<LicenseSummary[]>
}

/** The licenses and permits of a house, the first to end first, the renewed ones last. */
export function LicensesCard({ facility, load }: LicensesCardProps) {
  const { isAdministrator } = useSession()
  const base = `/locations/${facility.id}/licenses`
  const today = todayAt([facility])

  return (
    <CardSection
      title="Licenses and permits"
      action={isAdministrator && <ButtonLink to={`${base}/new`}>Add license</ButtonLink>}
    >
      <Loaded load={load} inCard>
        {(licenses) =>
          licenses.length === 0 ? (
            <CardText>None recorded.</CardText>
          ) : (
            <CardRows>
              {[...licenses]
                .sort((a, b) => Number(a.replaced) - Number(b.replaced))
                .map((license) => (
                  <CardRow
                    key={license.id}
                    to={`${base}/${license.id}`}
                    title={license.name}
                    detail={licenseText(license, today)}
                    tags={<LicenseTag license={license} today={today} />}
                  />
                ))}
            </CardRows>
          )
        }
      </Loaded>
    </CardSection>
  )
}
