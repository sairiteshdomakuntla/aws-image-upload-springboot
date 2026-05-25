import { useCallback, useEffect, useMemo, useState } from 'react'
import { ToastContext } from './useToast'
import './Toast.css'

let toastId = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (toast) => {
      const id = ++toastId
      setToasts((prev) => [...prev, { id, ...toast }])
      const ttl = toast.ttl ?? 3600
      setTimeout(() => dismiss(id), ttl)
    },
    [dismiss],
  )

  const api = useMemo(
    () => ({
      success: (msg) => push({ kind: 'success', message: msg }),
      error: (msg) => push({ kind: 'error', message: msg, ttl: 5200 }),
      info: (msg) => push({ kind: 'info', message: msg }),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function ToastItem({ toast, onDismiss }) {
  const [leaving, setLeaving] = useState(false)

  // Trigger the slide-out animation 280ms before the provider unmounts us.
  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), (toast.ttl ?? 3600) - 280)
    return () => clearTimeout(t)
  }, [toast.ttl])

  return (
    <div
      className={`toast toast-${toast.kind} ${leaving ? 'toast-leaving' : ''}`}
      onClick={onDismiss}
    >
      <span className="toast-icon" aria-hidden="true">
        {toast.kind === 'success' && '✓'}
        {toast.kind === 'error' && '!'}
        {toast.kind === 'info' && 'i'}
      </span>
      <span className="toast-message">{toast.message}</span>
    </div>
  )
}
