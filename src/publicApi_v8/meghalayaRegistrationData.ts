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

/**
 * Columns DevOps adds after a release ('Others' flags, 6.0.13). Each is written only once it exists: naming a
 * missing column would fail EVERY insert. Checked on the first registration and every 10 minutes until all
 * are present, so a column is used as soon as it is added -- no redeploy. Same approach as BNRC posting_level.
 */
export const OPTIONAL_COLUMNS = ['block_others', 'facility_type_others', 'facility_name_others']
/** Form field behind each optional column. */
const OPTIONAL_COLUMN_FIELDS: { [column: string]: string } = {
  block_others: 'blockOthers',
  facility_name_others: 'facilityNameOthers',
  facility_type_others: 'facilityTypeOthers',
}

/** INSERT for COLUMNS plus whichever optional columns exist. Exported for tests. */
export function buildInsertQuery(extraColumns: string[] = []) {
  const columns = [...COLUMNS, ...extraColumns]
  const placeholders = columns.map((_column, i) => '$' + (i + 1)).join(', ')
  return `INSERT INTO ${MEGHALAYA_REGISTRATION_TABLE} (${columns.join(', ')})
  VALUES (${placeholders})
  ON CONFLICT (unique_id) DO NOTHING`
}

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

/** Values for the given optional columns, in that order. Exported for tests. */
export function optionalColumnValues(record: MeghalayaRegistrationRecord, extraColumns: string[]) {
  return extraColumns.map((column) => text(record.form[OPTIONAL_COLUMN_FIELDS[column]], 20))
}

let optionalColumns: string[] = []
let optionalColumnsCheckedAt = 0

const getOptionalColumns = async (): Promise<string[]> => {
  if (optionalColumns.length === OPTIONAL_COLUMNS.length || Date.now() - optionalColumnsCheckedAt < TABLE_RECHECK_MS) {
    return optionalColumns
  }
  optionalColumnsCheckedAt = Date.now()
  try {
    const result = await getPool().query(
      'SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND column_name = ANY($2)',
      [MEGHALAYA_REGISTRATION_TABLE, OPTIONAL_COLUMNS]
    )
    // tslint:disable-next-line: no-any
    const present = (result.rows || []).map((row: any) => row.column_name)
    optionalColumns = OPTIONAL_COLUMNS.filter((column) => present.includes(column))
    const missing = OPTIONAL_COLUMNS.filter((column) => !present.includes(column))
    if (missing.length) {
      logInfo(`Meghalaya: ${MEGHALAYA_REGISTRATION_TABLE} is missing ${missing.join(', ')}; those values are kept on the profile only`)
    }
  } catch (error) {
    logError(`Meghalaya: could not check the optional ${MEGHALAYA_REGISTRATION_TABLE} columns`, JSON.stringify(error))
  }
  return optionalColumns
}

/** Writes one tracking row. Never throws; returns whether the row was written. */
export async function recordMeghalayaRegistration(record: MeghalayaRegistrationRecord): Promise<boolean> {
  try {
    if (!(await isTableReady())) {
      return false
    }
    const uniqueId = uuidv4()
    const extraColumns = await getOptionalColumns()
    const insertQuery = buildInsertQuery(extraColumns)
    const params = [...buildMeghalayaRegistrationRow(record, uniqueId, new Date()), ...optionalColumnValues(record, extraColumns)]
    const maxAttempts = 2
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await getPool().query(insertQuery, params)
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
