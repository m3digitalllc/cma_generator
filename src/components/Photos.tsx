import { useEffect, useRef, useState } from 'react'
import { PHOTO_BUCKET, supabase } from '../lib/supabase'
import { cx } from '../lib/utils'

function randomName(file: File): string {
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const rand = Math.random().toString(36).slice(2, 10)
  return `${Date.now()}-${rand}.${ext}`
}

interface PendingPhoto {
  path: string
  previewUrl: string
}

/**
 * Lets an operator take/pick photos. Each selected image is uploaded to Storage
 * immediately under `<uid>/...`; onChange reports the uploaded storage paths so
 * the parent can link them to a fault/inspection after it is created.
 */
export function PhotoPicker({
  userId,
  onChange,
  label = 'Add photos',
}: {
  userId: string
  onChange: (paths: string[]) => void
  label?: string
}) {
  const [photos, setPhotos] = useState<PendingPhoto[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)
    setError(null)
    const added: PendingPhoto[] = []
    for (const file of Array.from(files)) {
      const path = `${userId}/${randomName(file)}`
      const { error: upErr } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, file, { upsert: false, contentType: file.type })
      if (upErr) {
        setError(upErr.message)
        continue
      }
      added.push({ path, previewUrl: URL.createObjectURL(file) })
    }
    const next = [...photos, ...added]
    setPhotos(next)
    onChange(next.map((p) => p.path))
    setUploading(false)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function remove(path: string) {
    await supabase.storage.from(PHOTO_BUCKET).remove([path])
    const next = photos.filter((p) => p.path !== path)
    setPhotos(next)
    onChange(next.map((p) => p.path))
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {photos.map((p) => (
          <div key={p.path} className="relative h-20 w-20">
            <img
              src={p.previewUrl}
              alt=""
              className="h-20 w-20 rounded-lg object-cover ring-1 ring-slate-300"
            />
            <button
              type="button"
              onClick={() => remove(p.path)}
              className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-xs text-white shadow"
              aria-label="Remove photo"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-slate-500 hover:border-brand-500 hover:text-brand-700 disabled:opacity-50"
        >
          {uploading ? (
            <span className="text-xs">…</span>
          ) : (
            <>
              <span className="text-2xl leading-none">＋</span>
              <span className="text-[10px]">{label}</span>
            </>
          )}
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  )
}

/** Displays photos from storage paths, resolving signed URLs from the private bucket. */
export function PhotoGallery({ paths }: { paths: string[] }) {
  const [urls, setUrls] = useState<{ path: string; url: string }[]>([])
  const [active, setActive] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (paths.length === 0) {
        setUrls([])
        return
      }
      const { data } = await supabase.storage
        .from(PHOTO_BUCKET)
        .createSignedUrls(paths, 60 * 60)
      if (cancelled || !data) return
      setUrls(
        data
          .filter((d): d is typeof d & { signedUrl: string } => !!d.signedUrl)
          .map((d) => ({ path: d.path ?? '', url: d.signedUrl })),
      )
    }
    load()
    return () => {
      cancelled = true
    }
  }, [paths.join(',')]) // eslint-disable-line react-hooks/exhaustive-deps

  if (paths.length === 0) return null

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {urls.map((u) => (
          <button key={u.path} type="button" onClick={() => setActive(u.url)}>
            <img
              src={u.url}
              alt=""
              className="h-20 w-20 rounded-lg object-cover ring-1 ring-slate-300"
            />
          </button>
        ))}
      </div>
      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActive(null)}
        >
          <img
            src={active}
            alt=""
            className={cx('max-h-full max-w-full rounded-lg')}
          />
        </div>
      )}
    </>
  )
}
