const RUTAS = {
  inicio: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  malla: 'M3 3h7v7H3z M14 3h7v7h-7z M14 14h7v7h-7z M3 14h7v7H3z',
  semestre: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
  plan: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14',
  notas: 'M3 3v18h18 M7 15l4-5 3 3 5-7',
  horario: 'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4',
  opt: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  ajustes: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M7 10v4 M17 16v4',
  mas: 'M5 12h.01 M12 12h.01 M19 12h.01',
  cerrar: 'M6 6l12 12 M18 6 6 18',
  check: 'M4 12l5 5L20 6',
  reloj: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  meta: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 12h.01',
  alerta: 'M12 3 2 20h20z M12 10v4 M12 17h.01',
} as const

export type NombreIcono = keyof typeof RUTAS

/** Iconos de trazo (estilo Lucide, dibujados aquí): sin librería, heredan el color del texto (currentColor). */
export function Icono({ nombre, tamano = 20, grosor = 1.75, className }: { nombre: NombreIcono; tamano?: number; grosor?: number; className?: string }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={nombre === 'mas' ? 3 : grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={RUTAS[nombre]} />
    </svg>
  )
}
