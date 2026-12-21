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
