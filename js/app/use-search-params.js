import { useCallback, useEffect, useState } from '../view.js'

/**
 * Parâmetros da URL (`?root=a&type=minor`): `[params, setParams]`.
 * `setParams({ root: 'a' })` troca todos os parâmetros sem recarregar nem criar entrada no histórico.
 */
export function useSearchParams() {
  const [params, setValue] = useState(() => new URLSearchParams(location.search))
  useEffect(() => {
    const onPop = () => setValue(new URLSearchParams(location.search))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const setParams = useCallback((values) => {
    const next = new URLSearchParams(values)
    history.replaceState(null, '', `?${next}`)
    setValue(next)
  }, [])
  return [params, setParams]
}
