/*
  true desde 900 px (el punto de corte "amplio:" del tema).
  Sirve para poner el botón de guardar en el panel (computadora) o en una
  barra fija abajo (celular) sin dibujarlo dos veces.
*/
import { useEffect, useState } from 'react'

const CONSULTA = '(min-width: 900px)'

export default function usePantallaAmplia() {
  const [amplia, setAmplia] = useState(() => window.matchMedia(CONSULTA).matches)

  useEffect(() => {
    const medida = window.matchMedia(CONSULTA)
    const cambiar = () => setAmplia(medida.matches)
    medida.addEventListener('change', cambiar)
    return () => medida.removeEventListener('change', cambiar)
  }, [])

  return amplia
}
