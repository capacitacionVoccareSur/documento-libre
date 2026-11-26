"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { IconoCerrar } from "./Iconos"
import { googleDocsDirecto } from "@/lib/google-docs"

// Instructivo paso a paso: cómo dar el permiso de Google para crear el documento.
// Un paso con destino ilumina los elementos con ese selector (data-tour="…") y
// sombrea el resto; sin destino, la tarjeta va centrada (pasa en la ventana de Google).

interface Paso { destino?: string; titulo: string; texto: React.ReactNode }

const PASOS: Paso[] = googleDocsDirecto
  ? [
      {
        destino: '[data-tour="generar"]',
        titulo: "Tocá “Crear en Google Docs”",
        texto: (
          <>
            Cuando el formato esté completo, tocá este botón y después <b>Continuar</b> en el aviso. Se abre
            una ventana de Google para que le des permiso a esta página de crear el documento en tu Drive.
          </>
        ),
      },
      {
        titulo: "Elegí tu cuenta de Google",
        texto: (
          <>
            En la ventana de Google, elegí la cuenta donde querés guardar el documento.
            <span className="texto-2 mt-2 block">
              ¿No aparece la ventana? El navegador la bloqueó: tocá el aviso de ventana bloqueada en la barra
              de direcciones, elegí <b>permitir siempre</b> para este sitio y volvé a tocar el botón.
            </span>
          </>
        ),
      },
      {
        titulo: "Aceptá el permiso",
        texto: (
          <>
            Google te muestra qué va a poder hacer la página: ver y editar <b>solo los archivos de Google
            Drive que ella crea</b>. No ve el resto de tu Drive. Si aparece una casilla, marcala, y tocá{" "}
            <b>Continuar</b>.
          </>
        ),
      },
      {
        destino: '[data-tour="generar"]',
        titulo: "Listo",
        texto: (
          <>
            El documento se crea en tu Google Drive y se abre en una pestaña nueva. Las próximas veces Google
            ya no vuelve a preguntar: como mucho te pide elegir la cuenta.
            <span className="texto-2 mt-2 block">
              Si cerraste la ventana sin aceptar, no pasa nada: tocá el botón otra vez.
            </span>
          </>
        ),
      },
    ]
  : [
      {
        destino: '[data-tour="generar"]',
        titulo: "Tocá “Crear en Google Docs”",
        texto: "Se copia el documento y se abre uno nuevo en tu cuenta de Google: pegalo con Ctrl + V.",
      },
    ]

const MARGEN = 8 // aire alrededor de lo iluminado
const BORDE = 16 // distancia mínima a los bordes de la ventana

type Caja = { top: number; left: number; width: number; height: number }

function medir(selector?: string): Caja | null {
  if (!selector) return null
  const r = [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 0 && x.height > 0)
  if (!r.length) return null
  const top = Math.min(...r.map((x) => x.top))
  const left = Math.min(...r.map((x) => x.left))
  const bottom = Math.max(...r.map((x) => x.bottom))
  const right = Math.max(...r.map((x) => x.right))
  return { top: top - MARGEN, left: left - MARGEN, width: right - left + MARGEN * 2, height: bottom - top + MARGEN * 2 }
}

const sinMovimiento = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches

export default function Recorrido({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [i, setI] = useState(0)
  const [caja, setCaja] = useState<Caja | null>(null)
  const [altoTarjeta, setAltoTarjeta] = useState(220)
  const [vista, setVista] = useState({ w: 1024, h: 768 })
  const tarjeta = useRef<HTMLDivElement>(null)
  const botonSiguiente = useRef<HTMLButtonElement>(null)
  const paso = PASOS[i]
  const ultimo = i === PASOS.length - 1

  useEffect(() => { if (abierto) setI(0) }, [abierto])

  // Llevar el paso a la vista y seguirlo al desplazar o cambiar el tamaño
  useLayoutEffect(() => {
    if (!abierto) return
    const inicial = medir(paso.destino)
    if (inicial) {
      const libre = window.innerHeight - altoTarjeta - 40
      const destino = inicial.height < libre
        ? window.scrollY + inicial.top - Math.max(90, (libre - inicial.height) / 2)
        : window.scrollY + inicial.top - 90
      window.scrollTo({ top: Math.max(0, destino), behavior: sinMovimiento() ? "auto" : "smooth" })
    }
    const ubicar = () => {
      setCaja(medir(paso.destino))
      setVista({ w: window.innerWidth, h: window.innerHeight })
    }
    // Medir es barato (unos pocos rectángulos): se hace en cada evento, sin esperar
    // un cuadro de animación, así el foco nunca queda atrasado respecto de la página.
    ubicar()
    window.addEventListener("scroll", ubicar, true)
    window.addEventListener("resize", ubicar)
    return () => {
      window.removeEventListener("scroll", ubicar, true)
      window.removeEventListener("resize", ubicar)
    }
    // altoTarjeta solo afecta el desplazamiento inicial de cada paso
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, i, paso.destino])

  // Alto real de la tarjeta, para ubicarla arriba o abajo de lo iluminado
  useEffect(() => {
    const t = tarjeta.current
    if (!abierto || !t) return
    const ro = new ResizeObserver(() => setAltoTarjeta(t.offsetHeight))
    ro.observe(t)
    return () => ro.disconnect()
  }, [abierto])

  useEffect(() => { if (abierto) botonSiguiente.current?.focus({ preventScroll: true }) }, [abierto, i])

  const siguiente = useCallback(() => (ultimo ? onCerrar() : setI((n) => n + 1)), [ultimo, onCerrar])
  const anterior = useCallback(() => setI((n) => Math.max(0, n - 1)), [])

  useEffect(() => {
    if (!abierto) return
    const tecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onCerrar()
      else if (ev.key === "ArrowRight") siguiente()
      else if (ev.key === "ArrowLeft") anterior()
    }
    window.addEventListener("keydown", tecla)
    return () => window.removeEventListener("keydown", tecla)
  }, [abierto, siguiente, anterior, onCerrar])

  if (!abierto) return null

  // Posición de la tarjeta: debajo de lo iluminado, si no entra arriba, si no abajo de todo
  const ancho = Math.min(360, vista.w - BORDE * 2)
  let top: number
  let left: number
  if (!caja) {
    top = (vista.h - altoTarjeta) / 2
    left = (vista.w - ancho) / 2
  } else {
    const abajo = caja.top + caja.height + 12
    const arriba = caja.top - 12 - altoTarjeta
    top = abajo + altoTarjeta <= vista.h - BORDE ? abajo : arriba >= BORDE ? arriba : vista.h - altoTarjeta - BORDE
    left = Math.min(Math.max(caja.left + caja.width / 2 - ancho / 2, BORDE), vista.w - ancho - BORDE)
  }

  return (
    <>
      {/* Bloquea los clics en la página mientras dura el recorrido */}
      <div className="recorrido-bloqueo" aria-hidden />
      {/* Sin destino: solo el sombreado, sin el anillo de foco */}
      <div
        className="recorrido-foco"
        aria-hidden
        style={caja ?? { top: vista.h / 2, left: vista.w / 2, width: 0, height: 0, boxShadow: "0 0 0 9999px rgb(25 36 65 / .6)" }}
      />
      <div
        ref={tarjeta}
        className="recorrido-tarjeta"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recorrido-titulo"
        aria-describedby="recorrido-texto"
        style={{ top, left, width: ancho }}
      >
        <div className="flex items-start gap-3">
          <div className="flex-1">
            <p className="recorrido-contador">Paso {i + 1} de {PASOS.length}</p>
            <h2 id="recorrido-titulo" className="titulo-app text-base">{paso.titulo}</h2>
          </div>
          <button onClick={onCerrar} className="texto-2 -mr-1 -mt-0.5 rounded-md p-1 hover:text-current" aria-label="Cerrar instructivo">
            <IconoCerrar className="h-4 w-4" />
          </button>
        </div>
        <div id="recorrido-texto" className="mt-1.5 text-[13.5px] leading-relaxed">{paso.texto}</div>
        <div className="mt-4 flex items-center gap-2">
          <div className="recorrido-puntos mr-auto" aria-hidden>
            {PASOS.map((_, n) => <span key={n} className={n === i ? "activo" : n < i ? "hecho" : ""} />)}
          </div>
          {i > 0 && <button className="btn btn-fantasma" onClick={anterior}>Anterior</button>}
          <button ref={botonSiguiente} className="btn btn-primario" onClick={siguiente}>{ultimo ? "Finalizar" : "Siguiente"}</button>
        </div>
      </div>
    </>
  )
}
