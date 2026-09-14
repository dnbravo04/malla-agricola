import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { auth, db, firebaseListo } from './firebase'

interface AuthState {
  usuario: User | null
  cargando: boolean
  /** false si falta configurar Firebase (.env.local) — la UI debe ocultar el botón de Google, no solo fallar al tocarlo. */
  firebaseListo: boolean
  iniciarSesionConGoogle: () => Promise<void>
  /** No borra los datos locales de invitado — eso lo confirma el usuario aparte, en Ajustes. */
  cerrarSesion: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<User | null>(null)
  const [cargando, setCargando] = useState(firebaseListo)

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (u) => {
      setUsuario(u)
      setCargando(false)
    })
  }, [])

  async function iniciarSesionConGoogle() {
    if (!auth || !db) throw new Error('Firebase no está configurado (falta .env.local).')
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider())
    // Perfil por-usuario (displayName/email/creadoEn): solo agrega, nunca pisa config ni datos existentes.
    await setDoc(
      doc(db, 'usuarios', user.uid),
      { displayName: user.displayName, email: user.email, creadoEn: serverTimestamp() },
      { merge: true },
    )
  }

  async function cerrarSesion() {
    if (!auth) return
    await signOut(auth)
  }

  return (
    <AuthContext.Provider value={{ usuario, cargando, firebaseListo, iniciarSesionConGoogle, cerrarSesion }}>
      {children}
    </AuthContext.Provider>
  )
}

// El hook no tiene sentido sin su Provider; viven juntos a propósito (solo afecta HMR).
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
