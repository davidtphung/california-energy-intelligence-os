export function handleEiaRequest(
  rawUrl: string,
  env?: NodeJS.ProcessEnv,
  fetchImpl?: typeof fetch
): Promise<{ status: number; headers: Record<string, string>; body: unknown }>

export function eiaFetch(
  route: string,
  params: Record<string, unknown>,
  env: NodeJS.ProcessEnv | undefined,
  fetchImpl?: typeof fetch
): Promise<{ ok: boolean; status: number; error?: string; code?: string; rows?: unknown[] }>

export function clearEiaCache(): void
