import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import exifr from 'exifr'
import sharp from 'sharp'
import type { Plugin } from 'vite'

const VIRTUAL_ID = 'virtual:pixel-gallery'
const RESOLVED_ID = `\0${VIRTUAL_ID}`
const IMAGE_RE = /\.(jpe?g|png|webp|avif)$/i
const GRID_WIDTH = 800
const FULL_WIDTH = 2000
const PIPELINE_VERSION = 'v3'

type Rgb = readonly [number, number, number]

const DUOTONE_PAIRS: ReadonlyArray<{ shadow: Rgb; highlight: Rgb }> = [
  { shadow: [0x1b, 0x0b, 0x3a], highlight: [0xff, 0xd3, 0xe6] },
  { shadow: [0x2a, 0x0e, 0x6b], highlight: [0xf4, 0xf1, 0xea] },
]

function buildTwoColorDuotoneRgb(
  gray: Buffer,
  pair: { shadow: Rgb; highlight: Rgb },
): Buffer {
  const pixelCount = gray.length
  let sum = 0
  for (let i = 0; i < pixelCount; i += 1) {
    sum += gray[i]
  }
  const mean = pixelCount > 0 ? sum / pixelCount : 128
  // Lift midtones on dark photos (night/moon/sunset) so subjects stay legible.
  const gamma = mean < 72 ? 0.56 : mean < 105 ? 0.72 : 0.92

  const rgb = Buffer.allocUnsafe(pixelCount * 3)
  const sr = pair.shadow[0]
  const sg = pair.shadow[1]
  const sb = pair.shadow[2]
  const dr = pair.highlight[0] - sr
  const dg = pair.highlight[1] - sg
  const db = pair.highlight[2] - sb

  for (let i = 0; i < pixelCount; i += 1) {
    const t = Math.pow(gray[i] / 255, gamma)
    const out = i * 3
    rgb[out] = Math.round(sr + dr * t)
    rgb[out + 1] = Math.round(sg + dg * t)
    rgb[out + 2] = Math.round(sb + db * t)
  }
  return rgb
}

const EXIF_FIELDS = [
  'Model',
  'FocalLength',
  'FocalLengthIn35mmFormat',
  'FNumber',
  'ExposureTime',
  'ISO',
  'DateTimeOriginal',
  'ExifImageWidth',
  'ExifImageHeight',
] as const

export interface ExifPayload {
  Model?: unknown
  FocalLength?: unknown
  FocalLengthIn35mmFormat?: unknown
  FNumber?: unknown
  ExposureTime?: unknown
  ISO?: unknown
  DateTimeOriginal?: unknown
  ExifImageWidth?: unknown
  ExifImageHeight?: unknown
}

export interface PhotoFormatSources {
  avif: string
  webp: string
  jpeg: string
  width: number
  height: number
}

export interface DuoFormatSources {
  webp: string
  jpeg: string
  width: number
  height: number
}

export interface PixelPhotoRecord {
  id: string
  filename: string
  src: string
  fullSrc: string
  grid: PhotoFormatSources
  full: PhotoFormatSources
  duo: DuoFormatSources
  camera: string
  focalMm: number | null
  aperture: number | null
  exposureTime: number | null
  iso: number | null
  specs: string
  date: string | null
  width: number | null
  height: number | null
}

interface GeneratedAssetEntry {
  assetFileName: string
  urlPath: string
  cacheFilePath: string
  contentType: string
}

interface CacheManifestEntry {
  origWidth: number
  origHeight: number
  gridWidth: number
  gridHeight: number
  fullWidth: number
  fullHeight: number
}

export function formatShutter(exposure?: number): string | null {
  if (!exposure || !Number.isFinite(exposure) || exposure <= 0) return null
  if (exposure >= 1) {
    return `${exposure.toFixed(1).replace(/\.0$/, '')}s`
  }
  return `1/${Math.round(1 / exposure)}`
}

export function buildPhotoRecord(
  filename: string,
  index: number,
  exif: ExifPayload | null | undefined,
  variants?: {
    grid: PhotoFormatSources
    full: PhotoFormatSources
    duo: DuoFormatSources
    origWidth?: number | null
    origHeight?: number | null
  },
  basePath = '/',
): PixelPhotoRecord {
  const specs: string[] = []

  const focal35 =
    typeof exif?.FocalLengthIn35mmFormat === 'number' &&
    Number.isFinite(exif.FocalLengthIn35mmFormat) &&
    exif.FocalLengthIn35mmFormat > 0
      ? exif.FocalLengthIn35mmFormat
      : null
  const focalBase =
    typeof exif?.FocalLength === 'number' &&
    Number.isFinite(exif.FocalLength) &&
    exif.FocalLength > 0
      ? exif.FocalLength
      : null
  const focalMm = focal35 ?? focalBase
  if (focalMm !== null) {
    specs.push(`${Math.round(focalMm)}mm`)
  }

  const aperture =
    typeof exif?.FNumber === 'number' && Number.isFinite(exif.FNumber) && exif.FNumber > 0
      ? exif.FNumber
      : null
  if (aperture !== null) {
    specs.push(`f/${aperture.toFixed(1).replace(/\.0$/, '')}`)
  }

  const exposureTime =
    typeof exif?.ExposureTime === 'number' &&
    Number.isFinite(exif.ExposureTime) &&
    exif.ExposureTime > 0
      ? exif.ExposureTime
      : null
  if (exposureTime !== null) {
    const shutter = formatShutter(exposureTime)
    if (shutter) specs.push(shutter)
  }

  const iso =
    typeof exif?.ISO === 'number' && Number.isFinite(exif.ISO) && exif.ISO > 0
      ? Math.round(exif.ISO)
      : null
  if (iso !== null) {
    specs.push(`ISO ${iso}`)
  }

  let date: string | null = null
  if (exif?.DateTimeOriginal instanceof Date && !Number.isNaN(exif.DateTimeOriginal.getTime())) {
    date = exif.DateTimeOriginal.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    })
  } else if (typeof exif?.DateTimeOriginal === 'string' || typeof exif?.DateTimeOriginal === 'number') {
    const parsed = new Date(exif.DateTimeOriginal)
    if (!Number.isNaN(parsed.getTime())) {
      date = parsed.toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      })
    }
  }

  const exifWidth =
    typeof exif?.ExifImageWidth === 'number' && Number.isFinite(exif.ExifImageWidth)
      ? exif.ExifImageWidth
      : null
  const exifHeight =
    typeof exif?.ExifImageHeight === 'number' && Number.isFinite(exif.ExifImageHeight)
      ? exif.ExifImageHeight
      : null

  const width = variants?.origWidth ?? exifWidth
  const height = variants?.origHeight ?? exifHeight

  const camera =
    typeof exif?.Model === 'string' && exif.Model.trim().length > 0
      ? exif.Model.trim()
      : ''

  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`
  const encoded = encodeURIComponent(filename)
  const fallbackUrl = `${normalizedBase}photos/${encoded}`
  const grid: PhotoFormatSources = variants?.grid ?? {
    avif: fallbackUrl,
    webp: fallbackUrl,
    jpeg: fallbackUrl,
    width: width ?? GRID_WIDTH,
    height: height ?? 600,
  }
  const full: PhotoFormatSources = variants?.full ?? {
    avif: fallbackUrl,
    webp: fallbackUrl,
    jpeg: fallbackUrl,
    width: width ?? FULL_WIDTH,
    height: height ?? 1500,
  }
  const duo: DuoFormatSources = variants?.duo ?? {
    webp: grid.webp,
    jpeg: grid.jpeg,
    width: grid.width,
    height: grid.height,
  }

  return {
    id: `photo-${index + 1}`,
    filename,
    src: grid.jpeg,
    fullSrc: full.jpeg,
    grid,
    full,
    duo,
    camera,
    focalMm,
    aperture,
    exposureTime,
    iso,
    specs: specs.join('  '),
    date,
    width,
    height,
  }
}

async function ensureResponsiveVariants(
  fullPath: string,
  filename: string,
  index: number,
  cacheDir: string,
  basePath = '/',
): Promise<{
  grid: PhotoFormatSources
  full: PhotoFormatSources
  duo: DuoFormatSources
  origWidth: number
  origHeight: number
  assets: GeneratedAssetEntry[]
}> {
  const inputBuffer = await fs.promises.readFile(fullPath)
  const pairIndex = index % DUOTONE_PAIRS.length
  const hash = crypto
    .createHash('sha1')
    .update(PIPELINE_VERSION)
    .update(`-p${pairIndex}-`)
    .update(inputBuffer)
    .digest('hex')
    .slice(0, 8)
  const stem = path
    .parse(filename)
    .name.replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'photo'

  await fs.promises.mkdir(cacheDir, { recursive: true })
  const manifestPath = path.join(cacheDir, `${stem}-${hash}.json`)

  const makeAssetName = (
    sizeTag: '800' | '2000' | 'duo',
    ext: 'avif' | 'webp' | 'jpg',
  ) => `${stem}-${hash}-${sizeTag}.${ext}`

  const assetSpecs: Array<{
    sizeTag: '800' | '2000' | 'duo'
    ext: 'avif' | 'webp' | 'jpg'
    contentType: string
  }> = [
    { sizeTag: '800', ext: 'avif', contentType: 'image/avif' },
    { sizeTag: '800', ext: 'webp', contentType: 'image/webp' },
    { sizeTag: '800', ext: 'jpg', contentType: 'image/jpeg' },
    { sizeTag: '2000', ext: 'avif', contentType: 'image/avif' },
    { sizeTag: '2000', ext: 'webp', contentType: 'image/webp' },
    { sizeTag: '2000', ext: 'jpg', contentType: 'image/jpeg' },
    { sizeTag: 'duo', ext: 'webp', contentType: 'image/webp' },
    { sizeTag: 'duo', ext: 'jpg', contentType: 'image/jpeg' },
  ]

  let manifest: CacheManifestEntry | null = null
  if (fs.existsSync(manifestPath)) {
    const allCached = assetSpecs.every((s) =>
      fs.existsSync(path.join(cacheDir, makeAssetName(s.sizeTag, s.ext))),
    )
    if (allCached) {
      try {
        manifest = JSON.parse(
          await fs.promises.readFile(manifestPath, 'utf8'),
        ) as CacheManifestEntry
      } catch {
        manifest = null
      }
    }
  }

  if (!manifest) {
    const oriented = sharp(inputBuffer).rotate()
    const { data: orientedBuffer, info: orientedInfo } = await oriented
      .toBuffer({ resolveWithObject: true })

    const origWidth = orientedInfo.width
    const origHeight = orientedInfo.height
    const gridW = Math.min(GRID_WIDTH, origWidth)
    const gridH = Math.max(1, Math.round((origHeight / origWidth) * gridW))
    const fullW = Math.min(FULL_WIDTH, origWidth)
    const fullH = Math.max(1, Math.round((origHeight / origWidth) * fullW))

    const baseGrid = sharp(orientedBuffer).resize({
      width: GRID_WIDTH,
      withoutEnlargement: true,
    })
    const baseFull = sharp(orientedBuffer).resize({
      width: FULL_WIDTH,
      withoutEnlargement: true,
    })

    const { data: grayRaw, info: grayInfo } = await baseGrid
      .clone()
      .grayscale()
      .normalise()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const duoRgb = buildTwoColorDuotoneRgb(grayRaw, DUOTONE_PAIRS[pairIndex])
    const baseDuo = sharp(duoRgb, {
      raw: {
        width: grayInfo.width,
        height: grayInfo.height,
        channels: 3,
      },
    })

    const [
      gridAvif,
      gridWebp,
      gridJpg,
      fullAvif,
      fullWebp,
      fullJpg,
      duoWebp,
      duoJpg,
    ] = await Promise.all([
      baseGrid.clone().avif({ quality: 52, effort: 4 }).toBuffer(),
      baseGrid.clone().webp({ quality: 76 }).toBuffer(),
      baseGrid.clone().jpeg({ quality: 80, mozjpeg: true }).toBuffer(),
      baseFull.clone().avif({ quality: 58, effort: 4 }).toBuffer(),
      baseFull.clone().webp({ quality: 82 }).toBuffer(),
      baseFull.clone().jpeg({ quality: 84, mozjpeg: true }).toBuffer(),
      baseDuo.clone().webp({ quality: 78 }).toBuffer(),
      baseDuo.clone().jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
    ])

    const buffers: Record<string, Buffer> = {
      '800-avif': gridAvif,
      '800-webp': gridWebp,
      '800-jpg': gridJpg,
      '2000-avif': fullAvif,
      '2000-webp': fullWebp,
      '2000-jpg': fullJpg,
      'duo-webp': duoWebp,
      'duo-jpg': duoJpg,
    }

    await Promise.all(
      assetSpecs.map((s) =>
        fs.promises.writeFile(
          path.join(cacheDir, makeAssetName(s.sizeTag, s.ext)),
          buffers[`${s.sizeTag}-${s.ext}`],
        ),
      ),
    )

    manifest = {
      origWidth,
      origHeight,
      gridWidth: gridW,
      gridHeight: gridH,
      fullWidth: fullW,
      fullHeight: fullH,
    }
    await fs.promises.writeFile(manifestPath, JSON.stringify(manifest))
  }

  const normalizedBase = basePath.endsWith('/') ? basePath : `${basePath}/`
  const toPublicUrl = (name: string) => `${normalizedBase}photos/${name}`

  const assets: GeneratedAssetEntry[] = assetSpecs.map((s) => {
    const name = makeAssetName(s.sizeTag, s.ext)
    return {
      assetFileName: `photos/${name}`,
      urlPath: `/photos/${name}`,
      cacheFilePath: path.join(cacheDir, name),
      contentType: s.contentType,
    }
  })

  return {
    origWidth: manifest.origWidth,
    origHeight: manifest.origHeight,
    grid: {
      avif: toPublicUrl(makeAssetName('800', 'avif')),
      webp: toPublicUrl(makeAssetName('800', 'webp')),
      jpeg: toPublicUrl(makeAssetName('800', 'jpg')),
      width: manifest.gridWidth,
      height: manifest.gridHeight,
    },
    full: {
      avif: toPublicUrl(makeAssetName('2000', 'avif')),
      webp: toPublicUrl(makeAssetName('2000', 'webp')),
      jpeg: toPublicUrl(makeAssetName('2000', 'jpg')),
      width: manifest.fullWidth,
      height: manifest.fullHeight,
    },
    duo: {
      webp: toPublicUrl(makeAssetName('duo', 'webp')),
      jpeg: toPublicUrl(makeAssetName('duo', 'jpg')),
      width: manifest.gridWidth,
      height: manifest.gridHeight,
    },
    assets,
  }
}

async function scanAndProcessPhotos(
  photosDir: string,
  cacheDir: string,
  basePath = '/',
): Promise<{
  photos: PixelPhotoRecord[]
  assets: Map<string, GeneratedAssetEntry>
}> {
  const assets = new Map<string, GeneratedAssetEntry>()
  if (!fs.existsSync(photosDir)) {
    return { photos: [], assets }
  }

  const entries = await fs.promises.readdir(photosDir, { withFileTypes: true })
  const filenames = entries
    .filter((entry) => entry.isFile() && IMAGE_RE.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b))

  const photos = await Promise.all(
    filenames.map(async (filename, index) => {
      const fullPath = path.join(photosDir, filename)
      const [exif, processed] = await Promise.all([
        exifr
          .parse(fullPath, {
            pick: [...EXIF_FIELDS],
            gps: false,
          })
          .catch(() => null) as Promise<ExifPayload | null>,
        ensureResponsiveVariants(fullPath, filename, index, cacheDir, basePath),
      ])

      for (const asset of processed.assets) {
        assets.set(asset.urlPath, asset)
      }

      return buildPhotoRecord(
        filename,
        index,
        exif,
        {
          grid: processed.grid,
          full: processed.full,
          duo: processed.duo,
          origWidth: processed.origWidth,
          origHeight: processed.origHeight,
        },
        basePath,
      )
    }),
  )

  return { photos, assets }
}

export function pixelGalleryPlugin(): Plugin {
  const photosDir = path.resolve(process.cwd(), 'photos-original')
  const cacheDir = path.resolve(process.cwd(), 'node_modules/.cache/pixel-gallery')
  let basePath = '/'
  let assetMap = new Map<string, GeneratedAssetEntry>()
  let scanPromise: Promise<{
    photos: PixelPhotoRecord[]
    assets: Map<string, GeneratedAssetEntry>
  }> | null = null

  const ensureScan = async (force = false) => {
    if (!scanPromise || force) {
      scanPromise = scanAndProcessPhotos(photosDir, cacheDir, basePath).then((res) => {
        assetMap = res.assets
        return res
      })
    }
    return scanPromise
  }

  return {
    name: 'pixel-gallery',
    configResolved(config) {
      const resolved = config.base || '/'
      basePath = resolved.endsWith('/') ? resolved : `${resolved}/`
      scanPromise = null
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
      return undefined
    },
    async load(id) {
      if (id !== RESOLVED_ID) return undefined
      const { photos } = await ensureScan()
      return `export const pixelPhotos = ${JSON.stringify(photos)};`
    },
    async generateBundle() {
      const { assets } = await ensureScan()
      await Promise.all(
        Array.from(assets.values()).map(async (asset) => {
          const source = await fs.promises.readFile(asset.cacheFilePath)
          this.emitFile({
            type: 'asset',
            fileName: asset.assetFileName,
            source,
          })
        }),
      )
    },
    configureServer(server) {
      server.watcher.add(photosDir)

      server.middlewares.use(async (req, res, next) => {
        const reqPath = (req.url ?? '').split('?')[0]
        if (!reqPath.startsWith('/photos/')) {
          next()
          return
        }
        await ensureScan()
        const asset = assetMap.get(reqPath)
        if (!asset || !fs.existsSync(asset.cacheFilePath)) {
          next()
          return
        }
        res.setHeader('Content-Type', asset.contentType)
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
        fs.createReadStream(asset.cacheFilePath).pipe(res)
      })

      const handlePhotoChange = (filePath: string) => {
        const resolved = path.resolve(filePath)
        if (!resolved.startsWith(photosDir + path.sep) && resolved !== photosDir) {
          return
        }
        scanPromise = null
        const mod = server.moduleGraph.getModuleById(RESOLVED_ID)
        if (mod) {
          server.moduleGraph.invalidateModule(mod)
        }
        server.ws.send({ type: 'full-reload' })
      }

      server.watcher.on('add', handlePhotoChange)
      server.watcher.on('change', handlePhotoChange)
      server.watcher.on('unlink', handlePhotoChange)
    },
  }
}
