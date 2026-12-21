import type { Inspection, InspectionSummary } from '@/api/planned'
import { addMonths } from '@/lib/days'
import { Fields } from '@/sample/fields'
import { newId } from '@/sample/ids'
import { entriesUntil } from '@/sample/obligations'
import { readDocument, storeDocument } from '@/sample/routes/documents'
import { created, type Routes } from '@/sample/server'
import type { InspectionRow, Store } from '@/sample/store'
import { byId, documentsOf, documentView, entrySummary, named, today } from '@/sample/views'

export function inspectionSummary(store: Store, row: InspectionRow): InspectionSummary {
  const { id, facilityId, inspectedOn, subject, inspector, verdict } = row

  return {
    id,
    facility: named(store.facilities, facilityId),
    inspectedOn,
    subject,
    inspector,
    verdict,
  }
}

export function inspectionRoutes(store: Store): Routes {
  const kept = () => store.inspections.filter(({ voided }) => !voided)

  function view(row: InspectionRow, isAdministrator: boolean): Inspection {
    const proves = entriesUntil(store, addMonths(today(), 24), today()).filter(
      ({ key }) => store.proofs.get(key) === row.id,
    )

    return {
      ...inspectionSummary(store, row),
      documents: documentsOf(store, `inspection:${row.id}`, isAdministrator),
      proves: proves.map((entry) => entrySummary(store, entry)),
    }
  }

  function values(body: Record<string, unknown>) {
    const fields = new Fields(body)
    const facility = store.facilities.find(({ id }) => id === body.facilityId)
    if (!facility) fields.reject('facilityId', 'Choose a location.')
    const inspectedOn = fields.day('inspectedOn')
    if (inspectedOn > today()) {
      fields.reject('inspectedOn', 'A visit is logged once it has taken place.')
    }
    const read = {
      facilityId: facility?.id ?? '',
      inspectedOn,
      subject: fields.text('subject'),
      inspector: fields.text('inspector'),
      verdict:
        body.verdict === null
          ? null
          : fields.oneOf('verdict', ['passed', 'points_to_fix', 'failed'], 'Choose the verdict.'),
    }
    fields.check()

    return read
  }

  return {
    'GET /api/inspections': ({ query }) => {
      const facilityId = query.get('facilityId')

      return kept()
        .filter((row) => facilityId === null || row.facilityId === facilityId)
        .sort((a, b) => b.inspectedOn.localeCompare(a.inspectedOn))
        .map((row) => inspectionSummary(store, row))
    },
    'POST /api/inspections': ({ body, isAdministrator }) => {
      const row: InspectionRow = { id: newId(), ...values(body), voided: false }
      store.inspections.push(row)

      return created(view(row, isAdministrator))
    },
    'GET /api/inspections/:id': ({ params, isAdministrator }) =>
      view(byId(kept(), params.id), isAdministrator),
    'PATCH /api/inspections/:id': ({ params, body, isAdministrator }) => {
      const row = byId(kept(), params.id)
      if (body.voided === true) {
        row.voided = true
        for (const [entry, id] of store.proofs) if (id === row.id) store.proofs.delete(entry)
      } else {
        Object.assign(row, values({ ...row, ...body }))
      }

      return view(row, isAdministrator)
    },
    'POST /api/inspections/:id/documents': ({ params, body, account }) => {
      const row = byId(kept(), params.id)

      return created(
        documentView(
          store,
          storeDocument(store, `inspection:${row.id}`, readDocument(store, body), account),
        ),
      )
    },
  }
}
