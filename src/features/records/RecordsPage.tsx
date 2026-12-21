import { listComplaints } from '@/api/complaints'
import { listOwedDrills } from '@/api/drills'
import { listFileReviews } from '@/api/fileReviews'
import { listIncidents } from '@/api/incidents'
import { Loaded } from '@/components/CardSection'
import { PageTop } from '@/components/PageTop'
import { RowLink, RowList } from '@/components/RowLink'
import { Tag } from '@/components/Tag'
import { nextStep } from '@/features/records/words'
import { together, useLoad } from '@/hooks/useLoad'
import { useSession } from '@/hooks/useSession'
import { count } from '@/lib/words'

/** Where each kind of record is kept, and what is still waiting in it. */
export function RecordsPage() {
  const { account } = useSession()
  const load = together(
    useLoad(listOwedDrills()),
    useLoad(listIncidents()),
    useLoad(listComplaints()),
    useLoad(listFileReviews()),
  )

  return (
    <>
      <PageTop title="Records" />
      <Loaded load={load}>
        {([owed, incidents, complaints, reviews]) => {
          const reports = incidents.filter(({ reportedAt }) => reportedAt === null).length
          const open = complaints.filter((complaint) => nextStep(complaint)).length
          const missing = reviews.reduce((sum, { openCount }) => sum + openCount, 0)

          return (
            <RowList>
              <li>
                <RowLink
                  to="/records/drills"
                  title="Drills"
                  detail="Fire and disaster drills, on every shift"
                  tags={owed.length > 0 && <Tag tone="strong">{`${owed.length} still to do`}</Tag>}
                />
              </li>
              <li>
                <RowLink
                  to="/records/trainings"
                  title="Training sessions"
                  detail="Date, hours, and who completed it"
                />
              </li>
              <li>
                <RowLink
                  to="/records/file-reviews"
                  title="File reviews"
                  detail="What is missing in a staff file, and who brings it"
                  tags={
                    missing > 0 && <Tag tone="strong">{`${count(missing, 'paper')} missing`}</Tag>
                  }
                />
              </li>
              <li>
                <RowLink
                  to="/records/incidents"
                  title="Incidents"
                  detail="When it happened, the report, and who was told"
                  tags={
                    reports > 0 && <Tag tone="strong">{`${count(reports, 'report')} to add`}</Tag>
                  }
                />
              </li>
              <li>
                <RowLink
                  to="/records/complaints"
                  title="Complaints"
                  detail="The answer, the investigation and the written result"
                  tags={open > 0 && <Tag tone="strong">{`${open} open`}</Tag>}
                />
              </li>
              {account.role === 'administrator' && (
                <li>
                  <RowLink
                    to="/records/inspector-pack"
                    title="Inspector pack"
                    detail="The files an inspector asks for, with an index"
                  />
                </li>
              )}
            </RowList>
          )
        }}
      </Loaded>
    </>
  )
}
