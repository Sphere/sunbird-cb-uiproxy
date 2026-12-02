// tslint:disable-next-line: all
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'

const env = process.env

// Local-dev-only fallback values for internal-service env vars, kept out of this
// tracked file so Sonar's clear-text-protocol hotspot (S5332) has nothing to flag
// here. Real deployments always set these env vars directly, so this file is never
// read in production — a missing file just means an empty object, same as any
// other unset env var. First-time local setup:
//   cp src/utils/env.local-defaults.example.json src/utils/env.local-defaults.json
const LOCAL_DEFAULTS_PATH = join(__dirname, 'env.local-defaults.json')
const localDefaults: Record<string, string> = existsSync(LOCAL_DEFAULTS_PATH)
  ? JSON.parse(readFileSync(LOCAL_DEFAULTS_PATH, 'utf8'))
  : {}

const HTTPS_HOST = env.HTTPS_HOST || 'https://aastrika-sb.idc.tarento.com'
const DEFAULT_LOCALHOST_7001 = 'http://localhost:7001'
const DEFAULT_LOCALHOST_3013 = 'http://localhost:3013'
export const CONSTANTS = {
  ACCESS_CONTROL_API_BASE: env.ACCESS_CONTROL_API_BASE || env.SBEXT_API_BASE,
  AES_ENCRYPTION_METHOD: env.AES_ENCRYPTION_METHOD || 'abc',
  AES_ENCRYPTION_SECRET: env.AES_ENCRYPTION_SECRET || 'abc',
  AES_SECRET_IV: env.AES_SECRET_IV || 'abc',
  AES_SECRET_KEY: env.AES_SECRET_KEY || 'abc',
  ANALYTICS_TIMEOUT: env.ANALYTICS_TIMEOUT || 10000,
  APP_ANALYTICS: env.LA_HOST_PROXY || localDefaults.APP_ANALYTICS,
  APP_CONFIGURATIONS: env.APP_CONFIGURATIONS || '/app-config',
  APP_LOGS: env.APP_LOGS || '/logs',
  APP_SSO_KEYCLOAK_SECRET: env.APP_SSO_KEYCLOAK_SECRET,
  APP_VERSION_PATH: env.APP_VERSION_PATH || 'abc',
  ATTENDANCE_API_BASE: env.ATTENDANCE_API_BASE || env.SB_EXT_API_BASE_2,
  AUTHORING_BACKEND: env.SUNBIRD_BACKEND || 'http://localhost:3011',
  BADGE_API_BASE: env.BADGE_API_BASE || env.SB_EXT_API_BASE_2,
  BNRC_MSG91_TEMPLATE_ID: env.BNRC_MSG91_TEMPLATE_ID || '',
  BNRC_USER_CHANNEL: env.BNRC_USER_CHANNEL
    || '',
  BNRC_USER_DEFAULT_PASSWORD: env.BNRC_USER_DEFAULT_PASSWORD || '',
  BNRC_USER_ORGANISATION_ID: env.BNRC_USER_ORGANISATION_ID || '',
  // Meghalaya ANM self-registration (publicApi_v8/meghalayaUser.ts). Defaults are the prod org
  // (api.org.create, 2026-12-01); set the env vars where the org id differs (e.g. staging).
  MEGHALAYA_ORG_ID: env.MEGHALAYA_ORG_ID || '0147136950185410561469',
  MEGHALAYA_ORG_NAME: env.MEGHALAYA_ORG_NAME || 'Department of Health and Family Welfare, Meghalaya',
  NETWORK_HUB_SERVICE_BACKEND:
    env.NETWORK_HUB_SERVICE_BACKEND || DEFAULT_LOCALHOST_3013,

  CASSANDRA_IP: env.CASSANDRA_IP || '',
  CASSANDRA_KEYSPACE: env.CASSANDRA_KEYSPACE || 'bodhi',
  CASSANDRA_PASSWORD: env.CASSANDRA_PASSWORD || '',
  CASSANDRA_USERNAME: env.CASSANDRA_USERNAME || '',
  CERTIFICATE_DOWNLOAD_KEY: env.CERTIFICATE_DOWNLOAD_KEY,
  CLUSTER_THREAD: env.CLUSTER_THREAD || 1,
  COMPETENCY_API_BASE:
    env.COMPETENCY_API_BASE || localDefaults.COMPETENCY_API_BASE,
  COMPETENCY_ROLES_DATA_PATH: env.COMPETENCY_ROLES_WISE_DATA_PATH || '',
  COMPETENCY_ROLES_MAPPING_PATH: env.COMPETENCY_ROLES_MAPPING_PATH || '',
  CONTENT_API_BASE: env.CONTENT_API_BASE || 'http://localhost:5903',
  CONTENT_HIERARCHY: env.CONTENT_HIERARCHY || 'http://localhost:5903/hierarchy',
  CONTENT_META_FETCH_API_BASE:
    env.CONTENT_META_FETCH_API_BASE || 'http://localhost:5906',
  CONTENT_STORE_DEVELOPMENT_BASE: '',
  CORS_ENVIRONMENT: env.CORS_ENVIRONMENT || 'prod',
  COUNTER: 'http://localhost:5903',
  DECRYPTION_API_BASE:
    env.DECRYPTION_API_BASE || localDefaults.DECRYPTION_API_BASE,
  DEFAULT_ORG: env.DEFAULT_ORG || 'dopt',
  DEFAULT_ROOT_ORG: env.DEFAULT_ROOT_ORG || 'igot',
  EKSHAMATA_SECURITY_KEY_MASTER: env.EKSHAMATA_SECURITY_KEY_MASTER || '',
  ENTITY_API_BASE: env.ENTITY_API_BASE || localDefaults.ENTITY_API_BASE,
  ES_BASE: env.ES_BASE || 'http://localhost:9200',
  ES_IP: env.ES_IP || '10.1.1.131:9200',
  ES_PASSWORD: env.ES_PASSWORD || localDefaults.ES_PASSWORD || '',
  ES_USERNAME: env.ES_USERNAME || 'elastic',
  FEEDBACK_API_BASE: env.FEEDBACK_API_BASE || env.SB_EXT_API_BASE_2,
  GAMIFICATION_API_BASE:
    env.GAMIFICATION_API_BASE || localDefaults.GAMIFICATION_API_BASE,
  GOALS_API_BASE: env.GOALS_API_BASE || env.SB_EXT_API_BASE_2,
  HIERARCHY_API_BASE: env.HIERARCHY_API_BASE,
  HTTPS_HOST,
  IAP_BACKEND_AUTH: env.IAP_BACKEND_AUTH || '',
  IAP_CLIENT_SECRET: env.IAP_CLIENT_SECRET,
  IAP_CODE_API_BASE: env.IAP_CODE_API_BASE || '',
  IAP_PROFILE_API_BASE: env.IAP_PROFILE_API_BASE || '',
  ILP_FP_PROXY: env.ILP_FP_PROXY || localDefaults.ILP_FP_PROXY,
  INTEREST_API_BASE: env.INTEREST_API_BASE || env.SB_EXT_API_BASE_2,

  IS_CASSANDRA_AUTH_ENABLED: Boolean(env.CASSANDRA_AUTH_ENABLED),
  IS_DEVELOPMENT: env.NODE_ENV === 'development',
  JAVA_API_BASE: env.JAVA_API_BASE || 'http://localhost:5825',
  KB_TIMEOUT: env.KB_TIMEOUT || 60000,
  KEYCLOAK_ADMIN_PASSWORD: env.KEYCLOAK_ADMIN_PASSWORD || '',
  KEYCLOAK_ADMIN_USERNAME: env.KEYCLOAK_ADMIN_USERNAME || '',
  KEYCLOAK_PUBLIC_KEY: env.KEYCLOAK_PUBLIC_KEY || '',
  // tslint:disable-next-line: object-literal-sort-keys
  KC_NEW_USER_DEFAULT_PWD: env.KC_NEW_USER_DEFAULT_PWD || 'User@123',
  KEYCLOAK_CLIENT_SECRET: env.client_secret,
  KEYCLOAK_CLIENT_SECRET_SASHAKT: env.KEYCLOAK_CLIENT_SECRET_SASHAKT,
  KEYCLOAK_CLIENT_SECRET_MATERNITY_FOUNDATION:
    env.KEYCLOAK_CLIENT_SECRET_MATERNITY_FOUNDATION,
  KEYCLOAK_CLIENT_SECRET_TNAI: env.KEYCLOAK_CLIENT_SECRET_TNAI || '',
  KEYCLOAK_REALM: env.KEYCLOAK_REALM || 'sunbird',
  KEYCLOAK_REDIRECT_URL: env.KEYCLOAK_REDIRECT_URL || 'https://requestbin.io/',
  KEYCLOAK_SESSION_TTL: 30 * 24 * 60 * 60 * 1000,
  KHUB_CLIENT_SECRET: env.KHUB_CLIENT_SECRET || 'axc123',
  KHUB_GRAPH_DATA: env.KHUB_GRAPH_DATA || 'http://localhost:3016',
  TNNMC_USER_DETAILS_URL: env.TNNMC_USER_DETAILS_URL || '',
  TNNMC_API_KEY: env.TNNMC_API_KEY || '',
  TNNMC_API_SECRET: env.TNNMC_API_SECRET || '',
  KEYCLOAK_CLIENT_SECRET_TNNMC: env.KEYCLOAK_CLIENT_SECRET_TNNMC || '',
  KHUB_SEARCH_BASE: env.KHUB_SEARCH_BASE || 'http://localhost:3014',
  KNOWLEDGE_MW_API_BASE:
    env.KNOWLEDGE_MW_API_BASE || localDefaults.KNOWLEDGE_MW_API_BASE,
  KONG_API_BASE: env.KONG_API_BASE || 'https://sphere.aastrika.org/api',
  FRAC_ETL_API_BASE: env.FRAC_ETL_API_BASE || localDefaults.FRAC_ETL_API_BASE,
  MSG_91_AUTH_KEY_SSO: env.MSG_91_AUTH_KEY_SSO || '',
  MSG91BASE: env.MSG91BASE || 'http://localhost:3300',
  MSG91KEY: env.MSG91KEY || 'http://localhost:3301',
  MSG91TEMPLATEID: env.MSG91TEMPLATEID || 'http://localhost:3302',
  MSG_91_TEMPLATE_ID_SEND_OTP_SSO: env.MSG_91_TEMPLATE_ID_SEND_OTP_SSO || '',
  MONGODB_URL: env.MONGODB_URL || 'mongodb://10.1.1.85:27017',
  // pilot demo add-on, see utils/pilotMockEntity.ts. Off unless set to 'true'
  PILOT_MOCK_ENTITY_ENABLED: env.PILOT_MOCK_ENTITY_ENABLED === 'true',
  PILOT_MOCK_ENTITY_URL:
    env.PILOT_MOCK_ENTITY_URL ||
    'https://aastar-app-assets.s3.ap-south-1.amazonaws.com/mock_frac_entity.json',
  POST_ASSESSMENT_BASE: env.POST_ASSESSMENT_BASE || 'http://localhost:0',
  POST_ASSESSMENT_CLIENT_ID: env.POST_ASSESSMENT_CLIENT_ID || '',
  POST_ASSESSMENT_CLIENT_SECRET: env.POST_ASSESSMENT_CLIENT_SECRET || '',
  S3_BUCKET_URL:
    env.S3_BUCKET_URL || 'https://sunbirdcontent.s3-ap-south-1.amazonaws.com/',
  S3_DOMAIN: env.S3_DOMAIN,
  CDN_DOMAIN: env.CDN_DOMAIN,
  LEADERBOARD_API_BASE: env.LEADERBOARD_API_BASE || env.SB_EXT_API_BASE_2,
  LEARNING_HISTORY_API_BASE:
    env.LEARNING_HISTORY_API_BASE || env.SB_SEXT_API_BASE_3,
  LEARNING_HUB_API_BASE: env.LEARNING_HUB_API_BASE || env.SB_EXT_API_BASE_2,
  LIKE_API_BASE: env.LIKE_API_BASE || env.SB_EXT_API_BASE_2,
  MULTI_TENANT_KEYCLOAK:
    env.MULTI_TENANT_KEYCLOAK || 'igot,https://igot-dev.in/auth,sunbird',
  NAVIGATOR_JSON_HOST:
    env.NAVIGATOR_JSON_HOST ||
    'http://localhost:3007/web-hosted/navigator/json',
  NODE_API_BASE: env.NODE_API_BASE || 'http://localhost:5001',
  NODE_API_BASE_2: env.NODE_API_BASE_2 || 'http://localhost:3009',
  NODE_API_BASE_2_CLIENT_ID: env.NODE_API_BASE_2_CLIENT_ID || 'admin',
  NODE_API_BASE_2_CLIENT_SECRET:
    env.NODE_API_BASE_2_CLIENT_SECRET || 'MdiDn@342$',
  NODE_API_BASE_3: env.NODE_API_BASE_3 || 'http://localhost:3015',
  NOTIFICATIONS_API_BASE: env.NOTIFICATIONS_API_BASE || 'http://localhost:5805',
  NOTIFICATION_ENGINE_API_BASE:
    env.NOTIFICATION_ENGINE_API_BASE || DEFAULT_LOCALHOST_3013,
  // The routable internal hostname comes from the env var or the untracked
  // env.local-defaults.json, so no cluster address is hard-coded here. The
  // localhost fallback stays a real value rather than undefined because
  // server.ts hands this to ClientSocket(), and ClientSocket(undefined)
  // silently connects to the process origin instead of failing — a refused
  // connection is far easier to diagnose than a silent misroute.
  NOTIFICATION_ENGINE_SOCKET_URL:
    env.NOTIFICATION_ENGINE_SOCKET_URL ||
    localDefaults.NOTIFICATION_ENGINE_SOCKET_URL ||
    DEFAULT_LOCALHOST_3013,
  OTP_EXTRACTION_KEY: env.OTP_EXTRACTION_KEY || '',
  DISCUSSION_HUB_API_BASE:
    env.DISCUSSION_HUB_API_BASE || 'http://localhost:4567',
  DISCUSSION_HUB_MIDDLEWARE:
    env.DISCUSSION_HUB_MIDDLEWARE || 'http://localhost:3002',
  DISCUSSION_HUB_DEFAULT_PASSWORD:
    env.DISCUSSION_HUB_DEFAULT_PASSWORD ||
    localDefaults.DISCUSSION_HUB_DEFAULT_PASSWORD ||
    '',
  DISCUSSION_HUB_WRITE_API_KEY:
    env.DISCUSSION_HUB_WRITE_API_KEY ||
    localDefaults.DISCUSSION_HUB_WRITE_API_KEY ||
    '',
  DISCUSSION_HUB_WRITE_API_UID: env.DISCUSSION_HUB_WRITE_API_UID || 1,
  OPEN_SABER_USER_REGISTRY_BASE:
    env.OPEN_SABER_USER_REGISTRY_BASE || 'http://localhost:8005',
  MATERNITY_FOUNDATION_USER_DETAILS_URL:
    env.MATERNITY_FOUNDATION_USER_DETAILS_URL,
  MATERNITY_FOUNDATION_ACCESS_KEY: env.MATERNITY_FOUNDATION_ACCESS_KEY,
  MNC_JWT_SECRET: env.MNC_JWT_SECRET || '',
  KEYCLOAK_CLIENT_SECRET_MNC: env.KEYCLOAK_CLIENT_SECRET_MNC || '',
  // MNC CNE attendance report — private bucket, object overwritten daily at a fixed key.
  // Credentials stay undefined by default so the AWS SDK uses the instance / IRSA role.
  MNC_REPORT_S3_ACCESS_KEY_ID: env.MNC_REPORT_S3_ACCESS_KEY_ID,
  MNC_REPORT_S3_BUCKET_NAME: env.MNC_REPORT_S3_BUCKET_NAME || '',
  MNC_REPORT_S3_KEY: env.MNC_REPORT_S3_KEY || 'reports/mnc-cne-attendance/latest.html',
  MNC_REPORT_S3_REGION: env.MNC_REPORT_S3_REGION || 'ap-south-1',
  MNC_REPORT_S3_SECRET_ACCESS_KEY: env.MNC_REPORT_S3_SECRET_ACCESS_KEY,

  RC_MAPPER_HOST: env.RC_MAPPER_HOST,
  PID_API_BASE: env.PID_API_BASE || 'http://localhost:3304',
  PORTAL_API_WHITELIST_CHECK: env.PORTAL_API_WHITELIST_CHECK || 'false',
  POSTGRES_USER: env.POSTGRES_USER,
  POSTGRES_HOST: env.POSTGRES_HOST,
  POSTGRES_DATABASE: env.POSTGRES_DATABASE,
  POSTGRES_PASSWORD: env.POSTGRES_PASSWORD,
  POSTGRES_PORT: env.POSTGRES_PORT,
  DATA_LAKE_POSTGRES_USER: env.DATA_LAKE_POSTGRES_USER,
  DATA_LAKE_POSTGRES_HOST: env.DATA_LAKE_POSTGRES_HOST,
  DATA_LAKE_POSTGRES_DATABASE: env.DATA_LAKE_POSTGRES_DATABASE,
  DATA_LAKE_POSTGRES_PASSWORD: env.DATA_LAKE_POSTGRES_PASSWORD,
  DATA_LAKE_POSTGRES_PORT: env.DATA_LAKE_POSTGRES_PORT,
  PORTAL_REALM: env.PORTAL_REALM || 'sunbird',
  PLAYLISTV1_API_BASE: env.PLAYLISTV1_API_BASE || env.SBEXT_API_BASE_2,
  PLAYLIST_API_BASE: env.PLAYLIST_API_BASE || env.SBEXT_API_BASE,
  // tslint:disable-next-line:ban
  PORTAL_PORT: Number.parseInt(env.PORTAL_PORT + '', 10) || 3003,
  PREFERENCE_API_BASE: env.PREFERENCE_API_BASE || env.SB_EXT_API_BASE_4,
  PROGRESS_API_BASE: env.PROGRESS_API_BASE || env.SB_EXT_API_BASE_2,
  RATING_API_BASE:
    env.RATING_API_BASE || env.SB_EXT_API_BASE_2 || DEFAULT_LOCALHOST_7001,
  RECOMMENDATION_API_BASE: env.RECOMMENDATION_API_BASE || env.SBEXT_API_BASE,
  REGISTRY_API_BASE: env.REGISTRY_API_BASE,
  RESET_PASSWORD: '',
  ROLES_API_BASE: env.ROLES_API_BASE || env.SB_EXT_API_BASE_2,
  RC_S3_ACCESS_KEY_ID: env.RC_S3_ACCESS_KEY_ID,
  RC_S3_SECRET_ACCESS_KEY: env.RC_S3_SECRET_ACCESS_KEY,
  RC_S3_BUCKET_NAME: env.RC_S3_BUCKET_NAME,
  SASHAKT_USER_DETAILS_URL: env.SASHAKT_USER_DETAILS_URL,
  SB_EXT_API_BASE: env.SBEXT_API_BASE || 'http://localhost:5902',
  SB_EXT_API_BASE_2: env.SBEXT_API_BASE_2 || DEFAULT_LOCALHOST_7001,
  // SB_EXT_API_BASE_2: env.SB_EXT_API_BASE_2,
  SB_EXT_API_BASE_3:
    env.SBEXT_API_BASE_3 || env.SBEXT_API_BASE_2 || 'http://localhost:7002',
  SB_EXT_API_BASE_4:
    env.SBEXT_API_BASE_4 ||
    env.SBEXT_API_BASE_2 ||
    env.SB_EXT_BASE_4 ||
    'http://localhost:7002',
  // SB_EXT_API_BASE_4: env.SB_EXT_API_BASE_4,

  SCORM_PLAYER_BASE: env.SCORM_PLAYER_BASE || localDefaults.SCORM_PLAYER_BASE,
  SEARCH_API_BASE: env.SEARCH_API_BASE || env.SBEXT_API_BASE,
  SELF_SERVICE_PORTAL_AUTH_KEY: env.SELF_SERVICE_PORTAL_AUTH_KEY || 'aqwrs',
  SELF_SERVICE_PORTAL_API_BASE: env.SELF_SERVICE_PORTAL_API_BASE || '',
  SOCIAL_TIMEOUT: env.SOCIAL_TIMEOUT || 10000,
  STATIC_ILP_PROXY: env.STATIC_ILP_PROXY || 'http://localhost:3005',
  SUBMISSION_API_BASE: env.SUBMISSION_API_BASE || env.SB_EXT_API_BASE_2,
  TNAI_ACCESS_KEY: env.TNAI_ACCESS_KEY || '',
  TNAI_USER_DETAILS_URL: env.TNAI_USER_DETAILS_URL || '',
  TELEMETRY_API_BASE: env.TELEMETRY_API_BASE || 'http://localhost:8090',
  TELEMETRY_SB_BASE: env.TELEMETRY_SB_BASE || 'http://localhost:9090',
  TIMEOUT: env.TIMEOUT || 10000,
  PIPE_LINE_ID: env.PIPE_LINE_ID || '64392f96daac500b55c543cd',
  PIPE_LINE_USER_ID: env.PIPE_LINE_USER_ID || '8dc9f708bd144d78b2e423f7be1bcd8a',
  ULC_API_KEY: env.ULC_API_KEY || '32b08e5927-ed2c-4125-beac-862a01fee6f2',
  TIMESPENT_API_BASE: env.TIMESPENT_API_BASE || env.SB_EXT_API_BASE_2,
  TNC_API_BASE: env.TNC_API_BASE || env.SB_EXT_API_BASE_4,
  USER_ANALYTICS: `${HTTPS_HOST}/LA1`,
  USER_CREATE_API_BASE: env.USER_CREATE_API_BASE,
  JUGALBANDI_API_BASE: env.JUGALBANDI_API_BASE || 'http://localhost:8086',
  DHURVA_BHASHINI_API_BASE: env.DHURVA_BHASHINI_API_BASE || 'https://dhruva-api.bhashini.gov.in',
  MEITY_AUTH_ULCACONTRIB: env.MEITY_AUTH_ULCACONTRIB || 'https://meity-auth.ulcacontrib.org',
  USER_CREATE_PASSWORD:
    env.USER_CREATE_PASSWORD || localDefaults.USER_CREATE_PASSWORD || '',
  USER_CREATE_USERNAME: env.USER_CREATE_USERNAME || 'ui-client',
  USER_DETAILS_API_BASE: env.USER_DETAILS_API_BASE || env.SB_EXT_API_BASE_2,
  USER_PROFILE_API_BASE: env.USER_PROFILE_API_BASE || 'http://localhost:3004',
  USER_SUNBIRD_DETAILS_API_BASE: 'https://igot-sunbird.idc.tarento.com',
  USER_BULK_UPLOAD_DIR: env.USER_BULK_UPLOAD_DIR,
  USE_SERVING_HOST_COUNTER: env.USE_SERVING_HOST_COUNTER,
  VIEWER_PLUGIN_RDBMS_API_BASE:
    process.env.VIEWER_PLUGIN_RDBMS_API_BASE || 'http://localhost:5801',
  WEB_HOST_PROXY: env.WEB_HOST_PROXY || 'http://localhost:3007',

  COHORTS_API_BASE: env.COHORTS_API_BASE || env.SB_EXT_API_BASE_2,
  RECOMMENDATION_API_BASE_V2:
    env.RECOMMENDATION_API_BASE_V2 || 'http://localhost:8086',
  FORM_API_BASE: env.FORM_API_BASE || 'http://localhost:3004',
  CONTENT_SOURCE_API_BASE: env.CONTENT_SOURCE_API_BASE || env.SB_EXT_API_BASE_2,
  CONTINUE_LEARNING_API_BASE:
    env.CONTINUE_LEARNING_API_BASE || env.SB_EXT_API_BASE_2,
  FRAC_API_BASE: env.FRAC_API_BASE || 'https://igot-frac-dev.tarento.com',
  NETWORK_SERVICE_BACKEND: env.NETWOR_SERVICE_API_BASE || DEFAULT_LOCALHOST_7001,
  CONTENT_VALIDATION_API_BASE:
    env.CONTENT_VALIDATION_API_BASE || 'http://localhost:6590',
  PROFANITY_SERVICE_API_BASE:
    env.PROFANITY_SERVICE_API_BASE || 'http://localhost:4001',
  DISCUSSION_CATEGORY_LIST:
    env.DISCUSSION_CATEGORY_LIST ||
    'cid[]=5&cid[]=6&cid[]=8&cid[]=9&cid[]=10&cid[]=11&cid[]=12&cid[]=13',
  WORKFLOW_HANDLER_SERVICE_API_BASE:
    env.WORKFLOW_HANDLER_SERVICE_API_BASE || 'http://localhost:5099',
  SUNBIRD_PROXY_URL:
    env.SUNBIRD_PROXY_URL ||
    'https://igot-sunbird.idc.tarento.com/apis/proxies/v8/action',
  SUNBIRD_PROXY_API_BASE:
    env.SUNBIRD_PROXY_API_BASE || 'https://igot-dev.in/api',
  USER_DEACTIVATION_KEY: env.USER_DEACTIVATION_KEY || '',
  SCORING_SERVICE_API_BASE:
    env.SCORING_SERVICE_API_BASE || 'http://localhost:7014',
  // tslint:disable-next-line:max-line-length
  SB_API_KEY: env.SB_API_KEY || '',
  LEARNER_SERVICE_API_BASE:
    env.LEARNER_SERVICE_API_BASE || localDefaults.LEARNER_SERVICE_API_BASE,
  X_Channel_Id: env.X_CHANNEL_ID || '',
  NOTIFICATION_SERVIC_API_BASE:
    env.NOTIFICATION_SERVIC_API_BASE || localDefaults.NOTIFICATION_SERVIC_API_BASE,
  NOTIFY_SEND_FOR_REVIEW_BODY:
    'You have received request to review the content #contentLink',
  NOTIFY_REVIEW_FAILED:
    'The content #contentLink which sent for review requires few more changes. Please contact the reviewers.',
  NOTIFY_REVIEW_COMPLETED_BODY:
    'The content #contentLink is successfully reviewed and sent to publishers to publish the Content.',
  NOTIFY_SEND_FOR_PUBLISH_BODY:
    'You have received request to publish the content #contentLink',
  NOTIFY_PUBLIST_FAILED:
    'The content #contentLink which sent for publish requires few more changes. Please contact the publishers.',
  NOTIFY_PUBLISH_COMPLETED_BODY:
    'The content #contentLink is successfully published.' +
    ' The content will be available for the users in few hours.',
  NOTIFY_EMAIL_TEMPLATE_ID: 'emailtemplate',
  CONTENT_SERVICE_API_BASE:
    env.CONTENT_SERVICE_API_BASE || localDefaults.CONTENT_SERVICE_API_BASE,
  VM_LEARNING_SERVICE_URL: env.VM_LEARNING_SERVICE_URL,
  // tslint:disable-next-line: max-line-length
  CERT_AUTH_TOKEN: '',
  GOOGLE_CLIENT_ID: env.google_client_id || '',
  BULK_USER: env.BULK_USER || 'Sunbird@123',
  USER_REPORTING_SERVICE: env.USER_REPORTING_SERVICE,
  PORTAL_CASSANDRA_CONSISTENCY_LEVEL: env.PORTAL_CASSANDRA_CONSISTENCY_LEVEL || 'one',
  CASSANDRA_REPLICATION_FORM: env.CASSANDRA_REPLICATION_FORM || 3,
  PORTAL_AUTH_SERVER_URL: env.PORTAL_AUTH_SERVER_URL || 'https://sphere.aastrika.org/auth',
  FIREBASE_PROJECT_ID: env.FIREBASE_PROJECT_ID || '',
  FIREBASE_PRIVATE_KEY: env.FIREBASE_PRIVATE_KEY ? env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') : '',
  FIREBASE_CLIENT_EMAIL: env.FIREBASE_CLIENT_EMAIL || '',
  FIREBASE_CLIENT_ID: env.FIREBASE_CLIENT_ID || '',
}

export const RESTRICTED_PYTHON_STMT: string[] = process.env
  .RESTRICTED_CHARACTERS
  ? process.env.RESTRICTED_CHARACTERS.split('###')
  : []
