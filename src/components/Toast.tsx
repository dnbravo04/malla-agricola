import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

interface ToastContextValue {
  mostrar: (mensaje: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [mensaje, setMensaje] = useState<string | null>(null)
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>()

  const mostrar = useCallback((texto: string) => {
    clearTimeout(timeoutRef.current)
    setMensaje(texto)
    timeoutRef.current = setTimeout(() => setMensaje(null), 1800)
  }, [])

  return (
    <ToastContext.Provider value={{ mostrar }}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-md bg-tinta px-3.5 py-2 text-sm text-papel transition-opacity ${
          mensaje ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {mensaje}
      </div>
    </ToastContext.Provider>
  )
}

// El hook no tiene sentido sin su Provider; viven juntos a propósito (solo afecta HMR).
// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): (mensaje: string) => void {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast debe usarse dentro de <ToastProvider>')
  return ctx.mostrar
}
