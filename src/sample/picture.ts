import { FileContent } from '@/sample/server'

/** What every file shows when it is opened: one made-up page. */
export function sampleDocumentPicture(): FileContent {
  const lines = Array.from({ length: 16 }, (_, index) => {
    const width = [470, 500, 440, 490, 300][index % 5]
    const y = 300 + index * 34

    return `<rect x="70" y="${y}" width="${width}" height="9" rx="4" fill="#dfe4e8"/>`
  }).join('')
  const page = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 900" width="1280" height="1800" font-family="Helvetica, Arial, sans-serif">
<rect width="640" height="900" fill="#ffffff"/>
<rect x="70" y="70" width="500" height="4" fill="#2f5d4a"/>
<text x="70" y="135" font-size="40" font-weight="700" fill="#22282d">Sample document</text>
<text x="70" y="178" font-size="19" fill="#4b545b">An invented page. It stands in for the file</text>
<text x="70" y="204" font-size="19" fill="#4b545b">that would open here.</text>
${lines}
</svg>`

  return new FileContent('image/svg+xml', page)
}

/** How many lines fit on the page. */
const LINES = 40

/** The index of a pack, as a PDF of one page. The files themselves don't exist. */
export function indexPage(about: string[], lines: string[]): FileContent {
  const shown = lines.length > LINES ? lines.slice(0, LINES - 1) : lines
  const rest = lines.length - shown.length
  const words = [
    ...shown.map((line, index) => `${index + 1}.  ${line}`),
    ...(rest > 0 ? [`and ${rest} more`] : []),
  ]
  const text = [
    'BT /F2 20 Tf 60 730 Td (Sample document) Tj ET',
    'BT /F1 11 Tf 60 706 Td 15 TL',
    ...['An index of invented files.', ...about].map((line) => `(${escaped(line)}) Tj T*`),
    'ET',
    'BT /F1 10 Tf 60 645 Td 14.5 TL',
    ...words.map((line) => `(${escaped(line)}) Tj T*`),
    'ET',
  ].join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ]
  let file = '%PDF-1.4\n'
  const starts = objects.map((object, index) => {
    const start = file.length
    file += `${index + 1} 0 obj\n${object}\nendobj\n`

    return start
  })
  const table = starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('')
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${file.length}\n%%EOF`

  return new FileContent('application/pdf', file)
}

/** Plain letters only, so one character is one byte and the lengths above are right. */
function escaped(line: string): string {
  return line
    .slice(0, 95)
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/[\\()]/g, '\\$&')
}
