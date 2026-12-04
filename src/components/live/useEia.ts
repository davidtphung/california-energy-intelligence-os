import { useCallback, useEffect, useState } from 'react'
import { REFRESH } from '../../data/refreshRates'

export type EiaPoint = {
  value: number
  period: string
  periodUtc: string | null
  units: string | null
}

export type EiaBa = {
  id: string
  name: string
  demand: EiaPoint | null
  generation: EiaPoint | null
  interchange: EiaPoint | null
  forecast: EiaPoint | null
}

export type EiaRegions = {
  ok: boolean
  error?: string
  code?: string
  label?: string
  source?: string
  sourceUrl?: string
  gridMonitorUrl?: string
  unitNote?: string
  fetchedAt?: string
  units?: string | null
  balancingAuthorities?: EiaBa[]
  sharedHour?: {
    period: string
    periodUtc: string | null
    demandMw: number | null
    generationMw: number | null
    interchangeAbsMw: number | null
    demandBaCount: number
    generationBaCount: number
    interchangeBaCount: number
  } | null
}

export type EiaPair = {
  period: string
  from: string
  fromName: string
  to: string
  toName: string
  value: number
  units: string | null
}

export type EiaInterchange = {
  ok: boolean
  error?: string
  code?: string
  label?: string
  source?: string
  sourceUrl?: string
  unitNote?: string
  fetchedAt?: string
  period?: string | null
  periodUtc?: string | null
  pairs?: EiaPair[]
}

export type EiaHistoryPoint = {
  period: string
  periodUtc: string | null
  demandMw: number | null
  demandBaCount: number
  generationMw: number | null
  generationBaCount: number
  interchangeAbsMw: number | null
  interchangeBaCount: number
  forecastMw: number | null
  forecastBaCount: number
}

export type EiaHistory = {
  ok: boolean
  error?: string
  code?: string
  label?: string
  source?: string
  sourceUrl?: string
  unitNote?: string
  fetchedAt?: string
  respondent?: string | null
  series?: EiaHistoryPoint[]
}

export type EiaStateRow = {
  capacityMw: number | null
  capacityPeriod: string | null
  generationThousandMwh: number | null
  generationPeriod: string | null
  primeSource: string | null
  cleanSharePct: number | null
  cleanThousandMwh: number | null
  generationMixThousandMwh: number | null
  cleanSharePeriod: string | null
  fuels: { id: string | null; name: string; generationThousandMwh: number; clean: boolean }[]
  bySource: { id: string | null; name: string; capabilityMw: number }[] | null
  bySourceNote: string | null
  bySourcePeriod: string | null
  trade: {
    period: string
    netInterstateTradeMillionKwh: number | null
    internationalImportsMillionKwh: number | null
    internationalExportsMillionKwh: number | null
  } | null
}

export type EiaStates = {
  ok: boolean
  error?: string
  code?: string
  label?: string
  source?: string
  sourceUrl?: string
  fetchedAt?: string
  units?: Record<string, string>
  sources?: { id: string; url: string }[]
  warnings?: { dataset: string; error: string }[]
  states?: Record<string, EiaStateRow>
}

export function useEia<T extends { ok?: boolean; error?: string; code?: string }>(path: string | null) {
  const [body, setBody] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [loading, setLoading] = useState(Boolean(path))
  const [tick, setTick] = useState(0)

  const load = useCallback(async () => {
    if (!path) {
      setBody(null)
      setError(null)
      setCode(null)
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await fetch(path, { headers: { Accept: 'application/json' } })
      const json = (await res.json()) as T
      setBody(json)
      if (json && json.ok === false) {
        setError(json.error || `HTTP ${res.status}`)
        setCode(json.code ?? null)
      } else if (!res.ok) {
        setError(`HTTP ${res.status}`)
        setCode(null)
      } else {
        setError(null)
        setCode(null)
      }
    } catch (e) {
      setBody(null)
      setError(e instanceof Error ? e.message : 'EIA request failed')
      setCode(null)
    } finally {
      setLoading(false)
    }
  }, [path])

  useEffect(() => {
    void load()
    const id = window.setInterval(() => void load(), REFRESH.eiaCacheSec * 1000)
    return () => window.clearInterval(id)
  }, [load])

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])

  return { body, error, code, loading, tick, reload: load }
}
