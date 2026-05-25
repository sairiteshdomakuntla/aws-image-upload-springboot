import { createContext, useContext } from 'react'

// Context lives in its own module so Toast.jsx can stay component-only,
// which keeps Vite's React Fast Refresh happy.
export const ToastContext = createContext(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
