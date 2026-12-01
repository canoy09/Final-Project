import { useEffect, useRef, useState } from 'react'

// Loads data whenever `key` changes. Pass key = null to skip loading.
// Returns { data, error, loading, reload }.
export function useFetch(key, fetcher) {
  const [state, setState] = useState({ id: null, data: null, error: '' })
  const [tick, setTick] = useState(0)
  const fetcherRef = useRef(fetcher)
  const id = key == null ? null : `${key}#${tick}`

  useEffect(() => {
    fetcherRef.current = fetcher
  })

  useEffect(() => {
    if (id == null) return undefined
    let cancelled = false
    fetcherRef.current()
      .then((data) => { if (!cancelled) setState({ id, data, error: '' }) })
      .catch((err) => { if (!cancelled) setState({ id, data: null, error: err.message }) })
    return () => { cancelled = true }
  }, [id])

  const current = id != null && state.id === id
  return {
    data: current ? state.data : null,
    error: current ? state.error : '',
    loading: id != null && !current,
    reload: () => setTick((t) => t + 1),
  }
}
