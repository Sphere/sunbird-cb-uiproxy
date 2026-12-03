import { v4 as uuidv4 } from 'uuid'
import { CONSTANTS } from '../utils/env'
import { logError, logInfo } from '../utils/logger'

/**
 * Data-lake tracking for Meghalaya ANM self-registration: one row per /createUser attempt in
 * `meghalaya_registration_data`, the same way BNRC writes `bnrc_registration_data_prod`.
 *
 * DevOps creates the table (DDL in RELEASE_NOTES/6.0.10.md). Until it exists the insert is skipped, so the
 * proxy can be deployed first: the existence check runs on the first registration and again every
 * 10 minutes until the table is found -- no redeploy needed. A tracking failure never fails a registration.
 */
export const MEGHALAYA_REGISTRATION_TABLE = 'meghalaya_registration_data'

export interface MeghalayaJourney {
  createAccount: string
  isUserMigrated: boolean
  profileUpdate: string
  roleAssign: string
  userAlreadyExists: boolean
  userExistingOrganisation: string
}

export interface MeghalayaRegistrationRecord {
  /** Validated form values, or the raw ones when validation failed. */
  // tslint:disable-next-line: no-any
  form: { [key: string]: any }
  gender: string
  journey: MeghalayaJourney
  organisationId: string
  organisationName: string
  qualification: string
  /** Whether the user saw the success message. */
  registrationSuccess: boolean
  /** Joi message when the form was rejected; '' otherwise. */
  validationFailedReason?: string
}

const COLUMNS = [
  'unique_id', 'created_on', 'phone', 'first_name', 'last_name', 'dob', 'gender', 'qualification',
  'designation', 'role', 'role_for_in_service', 'service_type', 'appointed_by', 'district', 'block',
  'facility_name', 'facility_code', 'facility_type', 'organisation_id', 'organisation_name',
  'registration_source', 'create_account', 'role_assign', 'profile_update', 'is_user_migrated',
  'user_already_exists', 'user_existing_organisation', 'registration_success_message',
  'validation_status', 'validation_status_failed_reason', 'etl_updated_at',
]

const PLACEHOLDERS = COLUMNS.map((_column, i) => '$' + (i + 1)).join(', ')
const INSERT_QUERY = `INSERT INTO ${MEGHALAYA_REGISTRATION_TABLE} (${COLUMNS.join(', ')})
  VALUES (${PLACEHOLDERS})
  ON CONFLICT (unique_id) DO NOTHING`

/** Form values are untrusted when validation failed: always store a bounded string. */
// tslint:disable-next-line: no-any
const text = (value: any, max = 255) => {
  if (value === undefined || value === null) {
    return ''
  }
  return (typeof value === 'object' ? JSON.stringify(value) : String(value)).slice(0, max)
}

/** Row values in COLUMNS order. Exported for tests. */
export function buildMeghalayaRegistrationRow(record: MeghalayaRegistrationRecord, uniqueId: string, now: Date) {
  const { form, journey } = record
  const failedReason = record.validationFailedReason || ''
  return [
    uniqueId,
    now,
    text(form.phone, 20),
    text(form.firstName),
    text(form.lastName),
    text(form.dob, 20),
    record.gender,
    record.qualification,
    text(form.designation),
    text(form.role),
    text(form.roleForInService),
    text(form.serviceType),
    text(form.appointedBy),
    text(form.district),
    text(form.block),
    text(form.facilityName),
    text(form.facilityCode),
    text(form.facilityType),
    record.organisationId,
    record.organisationName,
    'Self Registration',
    journey.createAccount,
    journey.roleAssign,
    journey.profileUpdate,
    String(Boolean(journey.isUserMigrated)),
    String(Boolean(journey.userAlreadyExists)),
    text(journey.userExistingOrganisation),
    record.registrationSuccess ? 'success' : 'failed',
    failedReason ? 'failed' : 'success',
    text(failedReason, 1000),
    now,
  ]
}

// tslint:disable-next-line: no-any
let pool: any = null
// tslint:disable-next-line: no-any
const getPool = (): any => {
  if (!pool) {
    pool = new (require('pg')).Pool({
      connectionTimeoutMillis: 10000,
      database: CONSTANTS.DATA_LAKE_POSTGRES_DATABASE,
      host: CONSTANTS.DATA_LAKE_POSTGRES_HOST,
      idleTimeoutMillis: 30000,
      max: 5,
      password: CONSTANTS.DATA_LAKE_POSTGRES_PASSWORD,
      port: CONSTANTS.DATA_LAKE_POSTGRES_PORT,
      statement_timeout: 30000,
      user: CONSTANTS.DATA_LAKE_POSTGRES_USER,
    })
    // tslint:disable-next-line: no-any
    pool.on('error', (error: any) => logError('Meghalaya: idle data-lake connection error', JSON.stringify(error)))
  }
  return pool
}

let tableExists = false
let tableCheckedAt = 0
const TABLE_RECHECK_MS = 10 * 60 * 1000

const isTableReady = async (): Promise<boolean> => {
  if (tableExists || Date.now() - tableCheckedAt < TABLE_RECHECK_MS) {
    return tableExists
  }
  tableCheckedAt = Date.now()
  try {
    const result = await getPool().query('SELECT 1 FROM information_schema.tables WHERE table_name = $1', [MEGHALAYA_REGISTRATION_TABLE])
    tableExists = !!(result.rows && result.rows.length)
    if (!tableExists) {
      logInfo(`Meghalaya: ${MEGHALAYA_REGISTRATION_TABLE} does not exist yet; registration tracking skipped`)
    }
  } catch (error) {
    logError(`Meghalaya: could not check ${MEGHALAYA_REGISTRATION_TABLE}`, JSON.stringify(error))
  }
  return tableExists
}

/** Writes one tracking row. Never throws; returns whether the row was written. */
export async function recordMeghalayaRegistration(record: MeghalayaRegistrationRecord): Promise<boolean> {
  try {
    if (!(await isTableReady())) {
      return false
    }
    const uniqueId = uuidv4()
    const params = buildMeghalayaRegistrationRow(record, uniqueId, new Date())
    const maxAttempts = 2
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await getPool().query(INSERT_QUERY, params)
        logInfo('Meghalaya: registration tracked', uniqueId)
        return true
      } catch (error) {
        logError(`Meghalaya: tracking insert failed (attempt ${attempt}/${maxAttempts})`, JSON.stringify(error))
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1000))
        }
      }
    }
  } catch (error) {
    logError('Meghalaya: unexpected tracking error', JSON.stringify(error))
  }
  return false
}
