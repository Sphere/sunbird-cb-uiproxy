import { Pool, PoolConfig } from 'pg'
import { CONSTANTS } from './env'
import { logError } from './logger'

// 'pg' resolves to the YugabyteDB smart driver (@yugabytedb/pg, see package.json). It is a fork of
// node-postgres with the same API. With loadBalance 'false' it behaves like plain pg, so this module
// also works against a normal PostgreSQL server: point the host at it and leave YSQL_LOAD_BALANCE off.

export type YsqlDatabase = 'main' | 'dataLake'

// The smart driver's own options. @types/pg does not know them.
interface YsqlSmartOptions {
  loadBalance: string
  topologyKeys?: string
  ybServersRefreshInterval?: number
}

const connectionFor = (database: YsqlDatabase): PoolConfig =>
  database === 'main'
    ? {
      database: CONSTANTS.POSTGRES_DATABASE,
      host: CONSTANTS.POSTGRES_HOST,
      password: CONSTANTS.POSTGRES_PASSWORD,
      port: Number(CONSTANTS.POSTGRES_PORT),
      user: CONSTANTS.POSTGRES_USER,
    }
    : {
      database: CONSTANTS.DATA_LAKE_POSTGRES_DATABASE,
      host: CONSTANTS.DATA_LAKE_POSTGRES_HOST,
      password: CONSTANTS.DATA_LAKE_POSTGRES_PASSWORD,
      port: Number(CONSTANTS.DATA_LAKE_POSTGRES_PORT),
      user: CONSTANTS.DATA_LAKE_POSTGRES_USER,
    }

// The driver compares loadBalance with the STRING 'true'. A boolean true leaves it half on:
// some paths treat it as enabled, but node selection never runs. Always pass a string.
export const smartOptions = (): YsqlSmartOptions => {
  if (CONSTANTS.YSQL_LOAD_BALANCE !== 'true') {
    return { loadBalance: 'false' }
  }
  const options: YsqlSmartOptions = { loadBalance: 'true' }
  if (CONSTANTS.YSQL_TOPOLOGY_KEYS) {
    options.topologyKeys = CONSTANTS.YSQL_TOPOLOGY_KEYS
  }
  const refreshSecs = Number(CONSTANTS.YSQL_SERVERS_REFRESH_INTERVAL)
  if (refreshSecs > 0) {
    options.ybServersRefreshInterval = refreshSecs
  }
  return options
}

/**
 * Create a connection pool for one of the two YSQL databases. Each caller keeps its own pool and
 * its own size and timeouts, as before; what this adds is the load-balancing switch and an error
 * handler, without which an idle connection dropped by a node restart crashes the process.
 */
export const createYsqlPool = (database: YsqlDatabase, label: string, options: PoolConfig = {}): Pool => {
  const pool = new Pool({ ...connectionFor(database), ...options, ...smartOptions() } as PoolConfig)
  // tslint:disable-next-line: no-any
  pool.on('error', (error: any) => {
    logError(`${label}: idle database connection error`, JSON.stringify(error && error.message ? error.message : error))
  })
  return pool
}
