import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { clipboard, ClipboardItem, nativeImage } from 'electron'
import type { ScratchpadData } from '../../shared/archive'
import { copyCapture } from '../../shared/quickCapture'

export class MemoImages {
  constructor(private root: string) {}
  private path(id: unknown) {
    if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id))
      throw new Error('Immagine Memo non valida.')
    return join(this.root, 'memo-images', id + '.png')
  }
  async put(input: unknown) {
    if (
      typeof input !== 'string' ||
      input.length > 14_000_000 ||
      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(input)
    )
      throw new Error('Usa un’immagine PNG, JPEG o WebP fino a 10 MB.')
    const source = Buffer.from(input.slice(input.indexOf(',') + 1), 'base64')
    if (source.length > 10_000_000)
      throw new Error('Immagine troppo grande: massimo 10 MB.')
    if (
      source.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
      source.length >= 24 &&
      source.readUInt32BE(16) * source.readUInt32BE(20) > 20_000_000
    )
      throw new Error('Immagine troppo grande: massimo 20 megapixel.')
    const image = nativeImage.createFromBuffer(source),
      { width, height } = image.getSize()
    if (image.isEmpty() || width * height > 20_000_000)
      throw new Error('Immagine non leggibile o troppo grande.')
    const bytes = image.toPNG()
    if (bytes.length > 10_000_000)
      throw new Error('Immagine PNG troppo grande: massimo 10 MB.')
    const id = randomUUID()
    try {
      await mkdir(join(this.root, 'memo-images'), { recursive: true })
      await writeFile(this.path(id), bytes, { flag: 'wx' })
    } catch {
      throw new Error('Impossibile salvare l’immagine nei Memo.')
    }
    return { id, width, height, byteSize: bytes.length }
  }
  async bytes(id: string) {
    const path = this.path(id)
    try {
      return await readFile(path)
    } catch {
      throw new Error(
        'Immagine Memo non disponibile. Rimuovi il riferimento o aggiungila di nuovo.'
      )
    }
  }
  async read(id: string) {
    return (
      'data:image/png;base64,' +
      nativeImage
        .createFromBuffer(await this.bytes(id))
        .resize({ width: 300 })
        .toPNG()
        .toString('base64')
    )
  }
  async copy(
    data: ScratchpadData,
    groupId?: string,
    mode: 'all' | 'text' | 'images' = 'all'
  ) {
    if (
      (groupId !== undefined &&
        groupId !== '' &&
        !data.groups?.some((group) => group.id === groupId)) ||
      !['all', 'text', 'images'].includes(mode)
    )
      throw new Error('Selezione Memo non valida.')
    const images =
      mode === 'text'
        ? []
        : (data.images ?? [])
            .filter(
              (image) =>
                groupId === undefined || (image.groupId ?? '') === groupId
            )
            .sort((a, b) => a.number - b.number)
    const text = copyCapture(data, groupId)
    if (!images.length && mode === 'images')
      throw new Error('Nessuna immagine da copiare.')
    // Read every asset before changing the clipboard: a missing image must never cause a partial copy.
    const bytes = await Promise.all(images.map((image) => this.bytes(image.id)))
    const payload: Record<string, string | Blob> = {}
    if (mode !== 'images') payload['text/plain'] = text
    if (images.length) {
      const folder = join(this.root, 'memo-exports', randomUUID())
      try {
        await mkdir(folder, { recursive: true })
        const paths = await Promise.all(
          images.map(async (image, i) => {
            const path = join(folder, `IMMAGINE-${image.number}.png`)
            await writeFile(path, bytes[i])
            return pathToFileURL(path).href
          })
        )
        const files = [...paths]
        if (mode === 'all') {
          const memo = join(folder, 'Memo.txt')
          const references = images.map(image => `[IMMAGINE ${image.number}] → IMMAGINE-${image.number}.png`).join('\n')
          await writeFile(memo, text + '\n\nAllegati:\n' + references, 'utf8')
          files.unshift(pathToFileURL(memo).href)
        }
        payload['text/uri-list'] = files.join('\r\n')
        const escape = (value: string) =>
          value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
        if (mode !== 'images')
          payload['text/html'] =
            '<pre>' +
            escape(text) +
            '</pre>' +
            images
              .map(
                (image, i) =>
                  `<figure><figcaption>[IMMAGINE ${image.number}]</figcaption><img src="${escape(paths[i])}" alt="IMMAGINE ${image.number}"></figure>`
              )
              .join('')
        if (images.length === 1 && mode === 'images')
          payload['image/png'] = new Blob([new Uint8Array(bytes[0])], {
            type: 'image/png'
          })
      } catch {
        throw new Error(
          'Impossibile preparare tutte le immagini. Gli appunti non sono stati modificati.'
        )
      }
    }
    await clipboard.write([new ClipboardItem(payload)])
    return images.length
  }
}
