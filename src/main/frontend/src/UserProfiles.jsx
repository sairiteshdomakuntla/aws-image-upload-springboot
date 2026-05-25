import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { useDropzone } from 'react-dropzone'
import { useToast } from './useToast'
import './UserProfiles.css'

const API_BASE = 'http://localhost:8080/api/v1/user-profile'

// Curated Pexels portrait/abstract URLs used as placeholders while the
// backend has not yet served a real uploaded image for a profile.
const PEXELS_PLACEHOLDERS = [
  'https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/762020/pexels-photo-762020.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/733872/pexels-photo-733872.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/1681010/pexels-photo-1681010.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/3771118/pexels-photo-3771118.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/3119881/pexels-photo-3119881.jpeg?auto=compress&cs=tinysrgb&w=800',
  'https://images.pexels.com/photos/2873486/pexels-photo-2873486.jpeg?auto=compress&cs=tinysrgb&w=800',
]

// Two-color gradient palette used for avatars and ambient card glows. Picked
// to feel cohesive against the dark glass background.
const GRADIENTS = [
  ['#ff5ea0', '#7b5cff'],
  ['#7b5cff', '#00d4ff'],
  ['#ff8a3d', '#ff5ea0'],
  ['#36e2a4', '#00d4ff'],
  ['#f7c948', '#ff5ea0'],
  ['#7b5cff', '#36e2a4'],
  ['#ff5d6c', '#7b5cff'],
  ['#00d4ff', '#7b5cff'],
]

// Deterministic 32-bit hash of a string. Used to pick a stable placeholder
// image and avatar gradient per username so the UI doesn't shuffle on
// every render.
const hashString = (s) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

const placeholderFor = (username) =>
  PEXELS_PLACEHOLDERS[hashString(username) % PEXELS_PLACEHOLDERS.length]

const gradientFor = (username) =>
  GRADIENTS[hashString(username + ':grad') % GRADIENTS.length]

const initialsFor = (username) => {
  const parts = username.trim().split(/[\s._-]+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function GradientAvatar({ username, size = 44 }) {
  const [a, b] = gradientFor(username)
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${a} 0%, ${b} 100%)`,
        fontSize: size * 0.36,
      }}
      aria-hidden="true"
    >
      {initialsFor(username)}
    </div>
  )
}

function UploadProgressRing({ progress }) {
  // Conic gradient driven by --p ranges from 0..100. The inner ring punches
  // out the centre to leave a hollow ring.
  return (
    <div
      className="progress-ring"
      style={{ '--p': progress }}
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span className="progress-ring-value">{Math.round(progress)}%</span>
    </div>
  )
}

function UserProfileCard({ userProfile, onUploaded }) {
  const toast = useToast()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [stagedFile, setStagedFile] = useState(null)
  const [justUploaded, setJustUploaded] = useState(false)
  const [a, b] = gradientFor(userProfile.username)

  // Display priority:
  //   1. Local blob preview while the file is being uploaded (instant feedback).
  //   2. Real S3-backed download URL once the backend confirms it has a key
  //      stored (we add a cache-buster so a fresh upload doesn't show stale).
  //   3. Pexels placeholder for empty profiles.
  const remoteImageUrl = userProfile.userProfileImageLink
    ? `${API_BASE}/${userProfile.userProfileId}/image/download?t=${
        userProfile._cacheBust ?? 0
      }`
    : null
  const displayImage =
    previewUrl ?? remoteImageUrl ?? placeholderFor(userProfile.username)

  // Free the object URL the browser created so we don't leak memory when
  // the component unmounts or the file changes.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const doUpload = useCallback(
    async (file) => {
      setUploading(true)
      setProgress(0)
      const formData = new FormData()
      // Field name MUST be "file" — backend uses @RequestParam("file").
      formData.append('file', file)
      try {
        await axios.post(
          `${API_BASE}/${userProfile.userProfileId}/image/upload`,
          formData,
          {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (e) => {
              if (e.total) setProgress((e.loaded / e.total) * 100)
            },
          },
        )
        setProgress(100)
        setJustUploaded(true)
        setTimeout(() => setJustUploaded(false), 1400)
        toast.success(`Uploaded "${file.name}" for ${userProfile.username}`)
        // Hand control to the parent so it can mark the profile as
        // having an image and bump the cache-buster. After a short delay
        // we let go of the local blob preview, which causes the next
        // render to use the real S3-backed /image/download URL.
        onUploaded?.(userProfile.userProfileId)
        setTimeout(() => {
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev)
            return null
          })
          setStagedFile(null)
        }, 400)
      } catch (err) {
        console.error(err)
        const msg =
          err?.response?.data?.message ?? err?.message ?? 'Upload failed'
        toast.error(`${userProfile.username}: ${msg}`)
        // Roll the preview back so the card doesn't lie about state.
        setPreviewUrl(null)
        setStagedFile(null)
      } finally {
        setUploading(false)
      }
    },
    [userProfile, onUploaded, toast],
  )

  const onDrop = useCallback(
    (acceptedFiles, fileRejections) => {
      if (fileRejections?.length) {
        toast.error(
          fileRejections[0].errors?.[0]?.message ?? 'File was rejected',
        )
        return
      }
      const file = acceptedFiles[0]
      if (!file) return
      // Optimistic preview so the user sees their image instantly.
      const url = URL.createObjectURL(file)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
      setStagedFile(file)
      doUpload(file)
    },
    [doUpload, toast],
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject, open } =
    useDropzone({
      onDrop,
      accept: { 'image/*': [] },
      multiple: false,
      maxSize: 10 * 1024 * 1024, // 10 MB
      noClick: true,
      noKeyboard: false,
    })

  const idShort = userProfile.userProfileId
    ? userProfile.userProfileId.split('-')[0]
    : '——'

  return (
    <article
      className={`profile-card ${justUploaded ? 'is-celebrating' : ''}`}
      style={{
        '--grad-a': a,
        '--grad-b': b,
      }}
    >
      <div className="card-cover">
        <img
          src={displayImage}
          alt={`${userProfile.username} profile`}
          className="card-cover-img"
          loading="lazy"
        />
        <div className="card-cover-fade" />
        <span className="card-badge">
          <span className="card-badge-dot" />
          {userProfile.userProfileImageLink || previewUrl
            ? 'has image'
            : 'no image'}
        </span>
      </div>

      <div className="card-body">
        <header className="card-head">
          <GradientAvatar username={userProfile.username} />
          <div className="card-head-text">
            <h2 className="card-name">{userProfile.username}</h2>
            <code className="card-id" title={userProfile.userProfileId}>
              {idShort}
            </code>
          </div>
        </header>

        <div
          {...getRootProps({
            className: [
              'dropzone',
              isDragActive && 'dropzone-active',
              isDragReject && 'dropzone-reject',
              uploading && 'dropzone-uploading',
            ]
              .filter(Boolean)
              .join(' '),
          })}
        >
          <input {...getInputProps()} />

          {uploading ? (
            <div className="dz-state dz-state-uploading">
              <UploadProgressRing progress={progress} />
              <div className="dz-meta">
                <strong>Uploading…</strong>
                {stagedFile && (
                  <span className="dz-filename">
                    {stagedFile.name} · {formatBytes(stagedFile.size)}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="dz-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                  <path
                    d="M12 16V4M12 4l-4 4M12 4l4 4"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="dz-text">
                {isDragReject ? (
                  <strong>That file type isn’t accepted</strong>
                ) : isDragActive ? (
                  <strong>Release to upload</strong>
                ) : (
                  <>
                    <strong>Drop an image</strong>
                    <span className="dz-sub">PNG, JPG, GIF · up to 10 MB</span>
                  </>
                )}
              </div>
              <button
                type="button"
                className="dz-button"
                onClick={open}
                disabled={uploading}
              >
                Browse
              </button>
            </>
          )}
        </div>
      </div>

      <div className="card-glow" aria-hidden="true" />
    </article>
  )
}

function StatPill({ label, value }) {
  return (
    <div className="stat-pill">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
    </div>
  )
}

function Skeleton() {
  return (
    <article className="profile-card profile-card-skeleton" aria-hidden="true">
      <div className="card-cover skeleton-block" />
      <div className="card-body">
        <header className="card-head">
          <div className="skeleton-block skeleton-circle" />
          <div className="skeleton-lines">
            <div className="skeleton-block skeleton-line" />
            <div className="skeleton-block skeleton-line skeleton-line-sm" />
          </div>
        </header>
        <div className="skeleton-block skeleton-dropzone" />
      </div>
    </article>
  )
}

export default function UserProfiles() {
  const toast = useToast()
  const [userProfiles, setUserProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')

  // Tick is the manual refresh trigger; bumping it re-runs the fetch effect.
  // Keeping the network call inside useEffect (rather than calling a useCallback
  // that flips setState) satisfies React 19's set-state-in-effect rule.
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    axios
      .get(API_BASE)
      .then((res) => {
        if (cancelled) return
        setUserProfiles(res.data ?? [])
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        console.error(err)
        setError(err?.message ?? 'Failed to load')
        toast.error('Could not reach the backend at :8080')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshTick, toast])

  const refresh = useCallback(() => {
    setLoading(true)
    setRefreshTick((n) => n + 1)
  }, [])

  const handleUploaded = useCallback((userProfileId) => {
    // Backend now persists the S3 key on the profile. We don't know the
    // exact key here (the upload endpoint returns void) so we mark the
    // profile as having *some* image and bump a cache-buster — the next
    // GET /image/download fetches the new bytes from S3.
    setUserProfiles((prev) =>
      prev.map((p) =>
        p.userProfileId === userProfileId
          ? {
              ...p,
              userProfileImageLink: p.userProfileImageLink ?? 'uploaded',
              _cacheBust: Date.now(),
            }
          : p,
      ),
    )
  }, [])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return userProfiles
    return userProfiles.filter((p) => p.username?.toLowerCase().includes(q))
  }, [userProfiles, query])

  const withImage = userProfiles.filter((p) => p.userProfileImageLink).length

  return (
    <main className="page">
      <header className="hero">
        <div className="hero-eyebrow">
          <span className="hero-eyebrow-dot" />
          aws · s3 · spring boot
        </div>
        <h1 className="hero-title">
          Profile <span className="hero-title-grad">Gallery</span>
        </h1>
        <p className="hero-sub">
          Drag, drop and ship images straight to S3. One bucket. Zero
          ceremony.
        </p>

        <div className="hero-stats">
          <StatPill label="profiles" value={userProfiles.length} />
          <StatPill label="with image" value={withImage} />
          <StatPill
            label="empty slots"
            value={Math.max(userProfiles.length - withImage, 0)}
          />
        </div>

        <div className="hero-controls">
          <div className="search">
            <svg
              className="search-icon"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="11"
                cy="11"
                r="6.5"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M20 20l-3.5-3.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search profiles…"
              aria-label="Search profiles"
            />
            {query && (
              <button
                className="search-clear"
                onClick={() => setQuery('')}
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
          <button
            className="ghost-button"
            onClick={refresh}
            disabled={loading}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
              <path
                d="M3 12a9 9 0 0 1 15.5-6.3L21 8M21 4v4h-4M21 12a9 9 0 0 1-15.5 6.3L3 16M3 20v-4h4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Refresh
          </button>
        </div>
      </header>

      <section className="grid">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} />)
          : visible.map((p) => (
              <UserProfileCard
                key={p.userProfileId}
                userProfile={p}
                onUploaded={handleUploaded}
              />
            ))}
      </section>

      {!loading && !visible.length && !error && (
        <div className="empty">
          {query ? (
            <>
              <strong>No matches for “{query}”.</strong>
              <span>Try a different name.</span>
            </>
          ) : (
            <>
              <strong>No profiles yet.</strong>
              <span>Seed some on the backend to get started.</span>
            </>
          )}
        </div>
      )}

      {!loading && error && (
        <div className="empty empty-error">
          <strong>Backend unreachable.</strong>
          <span>{error}</span>
        </div>
      )}

      <footer className="page-footer">
        built with react · vite · spring boot · aws s3
      </footer>
    </main>
  )
}
