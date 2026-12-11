import axios from 'axios'
import express, { Request, Response } from 'express'
import Joi from 'joi'
import { CONSTANTS } from '../utils/env'
import { logError, logInfo } from '../utils/logger'
import {
  API_END_POINTS,
  REGISTRATION_SOURCE as registrationSource,
  USER_SUCCESS_REGISTRATION_MESSAGE as userSuccessRegistrationMessage,
} from '../utils/orgSignupConstants'
import {
  assignOrgSignupUserRole,
  createOrgSignupUser,
  getUserDetails,
  migrateOrgSignupUser,
  resendMsg91Otp,
  sendMsg91Otp,
  verifyMsg91Otp,
} from '../utils/orgSignupHelpers'
import { requiredPhoneValidator } from '../utils/orgSignupValidators'
import { MeghalayaJourney, recordMeghalayaRegistration } from './meghalayaRegistrationData'

/**
 * Meghalaya ANM self-registration (eagle-fusion /meghalaya/register). Same flow as the BNRC ANM
 * form: OTP send/resend/validate through MSG91, then /createUser creates the Sunbird user in the
 * Meghalaya org (or moves an existing Aastrika user there) and fills the profile.
 *
 * Org id and channel come from MEGHALAYA_ORG_ID / MEGHALAYA_ORG_NAME (default: the prod org). If either is empty,
 * /createUser answers 503.
 */
export const meghalayaUserCreation = express.Router()

export interface MeghalayaUserDetails {
  appointedBy: string
  block: string
  /** 'Others' when the block was typed, not picked from the state list ('' otherwise). */
  blockOthers: OthersFlag
  designation: 'ANM_MEGHALAYA'
  district: string
  dob: string
  facilityCode: string
  facilityName: string
  facilityNameOthers: OthersFlag
  facilityType: string
  facilityTypeOthers: OthersFlag
  firstName: string
  lastName: string
  phone: number
  role: 'In Service'
  roleForInService: 'Public Health Facility'
  serviceType: 'Regular' | 'Contractual'
}

const REQUIRED = 'any.required'
const ACCESS_DENIED_MESSAGE = 'Access denied! Please contact admin at help.ekshamata@gmail.com for support.'
const NOT_CONFIGURED_MESSAGE = 'Meghalaya registration is not open yet. Please try again later.'
/** Existing accounts in these orgs may be moved into the Meghalaya org on registration. */
const MIGRATABLE_ORGS = ['aastrika', 'SPhere Team 1']
/**
 * TNAI (Trained Nurses' Association of India) members may also register. The org name is written two ways
 * in this repo ("THE TRAINED NURSES ASSOCIATION OF INDIA (TNAI)" / "TRAINED NURSES' ASSOCIATION OF INDIA (TNAI)"),
 * so match on the "(TNAI)" tag rather than one exact spelling.
 */
const TNAI_ORG = /\(TNAI\)\s*$/i

/** True when an existing account in this root org may be moved into the Meghalaya org. */
export function isMigratableOrg(rootOrgName: string) {
  const name = String(rootOrgName || '').trim()
  return MIGRATABLE_ORGS.includes(name) || TNAI_ORG.test(name)
}
/** Every Meghalaya ANM is female and ANM-qualified, so the form no longer asks; the profile stores these. */
export const MEGHALAYA_ANM_GENDER = 'Female'
export const MEGHALAYA_ANM_QUALIFICATION = 'ANM'

/** Same rules as the eagle-fusion form, so the API never stores what the form would refuse. */
const NAME = Joi.string().trim().pattern(/^[A-Za-z][A-Za-z\s.']*$/).max(60)
const PLACE = Joi.string().trim().pattern(/^[A-Za-z0-9][A-Za-z0-9 ,.()/'&+-]*$/).max(120)
const MIN_AGE = 18
const MAX_AGE = 70

/**
 * blockOthers / facilityTypeOthers / facilityNameOthers: 'Others' when the learner typed the value because it
 * is not in the state list (same flag as the MP and BNRC forms; the typed value is in the field itself).
 * Optional and '' by default, so a form page loaded before this release still registers.
 */
export type OthersFlag = 'Others' | ''
const OTHERS_FLAG = Joi.string().valid('Others', '').default('')

/** Age in whole years for a DD/MM/YYYY date (the format profiles store), or NaN when it is not a real date. */
export function ageFromDob(dob: string, today = new Date()) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dob || '')
  if (!match) {
    return NaN
  }
  const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return NaN
  }
  const birthdayPassed = today.getMonth() > month - 1 || (today.getMonth() === month - 1 && today.getDate() >= day)
  return today.getFullYear() - year - (birthdayPassed ? 0 : 1)
}

const DOB = Joi.string().custom((value: string, helpers) => {
  const age = ageFromDob(value)
  if (Number.isNaN(age)) {
    return helpers.error('dob.invalid')
  }
  return age < MIN_AGE || age > MAX_AGE ? helpers.error('dob.age') : value
}).messages({
  'dob.age': `Age must be between ${MIN_AGE} and ${MAX_AGE} years`,
  'dob.invalid': 'Date of birth must be a valid DD/MM/YYYY date',
})

export const meghalayaSchema = Joi.object({
  appointedBy: Joi.when('serviceType', {
    is: 'Contractual',
    otherwise: Joi.string().valid('').default(''),
    then: PLACE.required().messages({ [REQUIRED]: 'Appointed by is required for contractual staff' }),
  }),
  block: PLACE.required().messages({ [REQUIRED]: 'Block is required' }),
  blockOthers: OTHERS_FLAG,
  // Removed from the form. Accepted and dropped so a page loaded before the release still registers.
  deployedFrom: Joi.any().strip(),
  // The ANM form has no designation field; it always sends this one.
  designation: Joi.string().valid('ANM_MEGHALAYA').required(),
  district: PLACE.required().messages({ [REQUIRED]: 'District is required' }),
  dob: DOB.required().messages({ [REQUIRED]: 'Date of birth is required' }),
  /** HFR facility id (e.g. IN1710000677); '' when the facility was typed. */
  facilityCode: Joi.string().trim().pattern(/^IN\d{10}$/).allow('').default(''),
  facilityName: PLACE.required().messages({ [REQUIRED]: 'Facility name is required' }),
  facilityNameOthers: OTHERS_FLAG,
  facilityType: PLACE.required().messages({ [REQUIRED]: 'Facility type is required' }),
  facilityTypeOthers: OTHERS_FLAG,
  firstName: NAME.required().messages({ [REQUIRED]: 'First name is required' }),
  gender: Joi.any().strip(), // removed from the form; stored as MEGHALAYA_ANM_GENDER
  lastName: NAME.required().messages({ [REQUIRED]: 'Last name is required', 'string.empty': 'Last name is required' }),
  phone: requiredPhoneValidator.min(6000000000).max(9999999999)
    .messages({ 'number.max': 'Phone number is invalid', 'number.min': 'Phone number is invalid' }),
  qualification: Joi.any().strip(), // removed from the form; stored as MEGHALAYA_ANM_QUALIFICATION
  role: Joi.string().valid('In Service').required(),
  roleForInService: Joi.string().valid('Public Health Facility').required(),
  serviceType: Joi.string().valid('Regular', 'Contractual').required()
    .messages({ 'any.only': 'Employment type must be Regular or Contractual', [REQUIRED]: 'Employment type is required' }),
})

/** The Meghalaya org from env, or null while it is not configured. */
export function getMeghalayaOrg() {
  const orgId = CONSTANTS.MEGHALAYA_ORG_ID
  const orgName = CONSTANTS.MEGHALAYA_ORG_NAME
  return orgId && orgName ? { orgId, orgName } : null
}

const respondFailed = (res: Response, status: number, message: string) => res.status(status).json({ message, status: 'FAILED' })

/** Fills the profile from the registration form: personal, academic and posting details. */
export async function updateMeghalayaProfile(user: MeghalayaUserDetails, userId: string) {
  const org = getMeghalayaOrg()
  try {
    await axios({
      data: {
        request: {
          firstName: user.firstName,
          lastName: user.lastName,
          profileDetails: {
            preferences: { language: 'en' },
            profileReq: {
              academics: [{ nameOfInstitute: '', nameOfQualification: MEGHALAYA_ANM_QUALIFICATION, type: 'GRADUATE', yearOfPassing: '' }],
              id: userId,
              personalDetails: {
                countryCode: '+91',
                dob: user.dob,
                email: '',
                firstname: user.firstName,
                gender: MEGHALAYA_ANM_GENDER,
                knownLanguages: [],
                mobile: String(user.phone),
                phone: String(user.phone),
                postalAddress: `India, Meghalaya, ${user.district}`,
                // No primaryEmail: the user service fails the whole update when primaryEmail breaks its schema,
                // and '' always does (lern UserExtendedProfileSchemaValidator). The form collects no email.
                regNurseRegMidwifeNumber: 'NA',
                registrationSource,
                surname: user.lastName,
              },
              professionalDetails: [{
                appointedBy: user.appointedBy,
                block: user.block,
                blockOthers: user.blockOthers || '',
                completePostalAddress: '',
                designation: user.designation,
                doj: '',
                facilityCode: user.facilityCode,
                facilityName: user.facilityName,
                facilityNameOthers: user.facilityNameOthers || '',
                facilityType: user.facilityType,
                facilityTypeOthers: user.facilityTypeOthers || '',
                name: org ? org.orgName : '',
                nameOther: '',
                orgType: 'Government',
                // A category the profile's Work Info page knows (Healthcare Worker / Volunteer / ASHA / Student /
                // Faculty / Others); the specific post is in designation.
                profession: 'Healthcare Worker',
                professionOtherSpecify: '',
                qualification: MEGHALAYA_ANM_QUALIFICATION,
                roleForInService: user.roleForInService,
                serviceType: user.serviceType,
              }],
              userId,
            },
          },
          userId,
        },
      },
      headers: { authorization: CONSTANTS.SB_API_KEY },
      method: 'PATCH',
      url: API_END_POINTS.profileUpdate,
    })
    return true
  } catch (error) {
    // The reason is in the response body; JSON.stringify(error) drops it and dumps the request's auth header.
    logError('Meghalaya: error while updating the user profile', String(error?.response?.status),
      JSON.stringify(error?.response?.data))
    return false
  }
}

const meghalayaOrgName = () => (getMeghalayaOrg() || { orgName: '' }).orgName
const meghalayaOrgId = () => (getMeghalayaOrg() || { orgId: '' }).orgId

meghalayaUserCreation.post('/createUser', async (req: Request, res: Response) => {
  const formValues = req.body?.value?.request?.formValues
  const journey: MeghalayaJourney = {
    createAccount: 'failed', isUserMigrated: false, profileUpdate: 'failed', roleAssign: 'failed',
    userAlreadyExists: false, userExistingOrganisation: 'NA',
  }
  // tslint:disable-next-line: no-any
  let trackedForm: { [key: string]: any } = formValues && typeof formValues === 'object' ? formValues : {}
  /** Responds first, then writes the tracking row (it never throws, so it is not awaited). */
  const finish = (status: number, message: string, validationFailedReason = '') => {
    const success = status === 200
    if (success) {
      res.status(200).json({ message, status: 'SUCCESS' })
    } else {
      respondFailed(res, status, message)
    }
    void recordMeghalayaRegistration({
      form: trackedForm, gender: MEGHALAYA_ANM_GENDER, journey: { ...journey },
      organisationId: meghalayaOrgId(), organisationName: meghalayaOrgName(),
      qualification: MEGHALAYA_ANM_QUALIFICATION, registrationSuccess: success, validationFailedReason,
    })
  }
  try {
    if (!getMeghalayaOrg()) {
      logError('Meghalaya: MEGHALAYA_ORG_ID / MEGHALAYA_ORG_NAME are not set')
      return respondFailed(res, 503, NOT_CONFIGURED_MESSAGE)
    }
    const { error, value } = meghalayaSchema.validate(formValues || {}, { abortEarly: false })
    if (error) {
      logInfo('Meghalaya: registration rejected by validation', error.message)
      return finish(400, error.message, error.message)
    }
    const user = value as MeghalayaUserDetails
    trackedForm = user
    logInfo('Meghalaya: registration request', JSON.stringify({
      block: user.block, designation: user.designation, district: user.district, facilityCode: user.facilityCode,
      facilityType: user.facilityType, phone: `******${String(user.phone).slice(-4)}`, serviceType: user.serviceType,
    }))

    const existing = await getUserDetails(user.phone)
    if (existing.message === 'failed') {
      return finish(400, ACCESS_DENIED_MESSAGE)
    }
    if (existing.userDetails) {
      const account = existing.userDetails
      journey.userAlreadyExists = true
      journey.userExistingOrganisation = account.rootOrgName
      if (account.rootOrgName === meghalayaOrgName()) {
        // Already in Meghalaya: refresh the posting details.
        journey.profileUpdate = (await updateMeghalayaProfile(user, account.id)) ? 'success' : 'failed'
      } else if (isMigratableOrg(account.rootOrgName)) {
        journey.isUserMigrated = await migrateOrgSignupUser(account.id, meghalayaOrgName(), 'Meghalaya')
        if (!journey.isUserMigrated) {
          // The account is still in its old org: leave its role and profile untouched.
          logInfo('Meghalaya: migration failed', JSON.stringify(journey))
          return finish(400, ACCESS_DENIED_MESSAGE)
        }
        // Moved: the account is now a Meghalaya account, so give it the role and the Meghalaya profile.
        const roleAssigned = await assignOrgSignupUserRole(account.id, user, meghalayaOrgId)
        journey.roleAssign = roleAssigned ? 'success' : 'failed'
        journey.profileUpdate = (await updateMeghalayaProfile(user, account.id)) ? 'success' : 'failed'
        if (!roleAssigned) {
          logInfo('Meghalaya: role assignment failed after migration', JSON.stringify(journey))
          return finish(400, ACCESS_DENIED_MESSAGE)
        }
      } else {
        // Belongs to another state's org: do not move it silently.
        logInfo('Meghalaya: phone belongs to another organisation', JSON.stringify(journey))
        return finish(400, ACCESS_DENIED_MESSAGE)
      }
      logInfo('Meghalaya: registration journey', JSON.stringify(journey))
      if (journey.profileUpdate === 'failed') {
        // Without the profile the account has no posting details, so do not report success.
        return finish(400, ACCESS_DENIED_MESSAGE)
      }
      return finish(200, userSuccessRegistrationMessage)
    }

    const created = await createOrgSignupUser(user, 'meghalaya', meghalayaOrgName)
    if (!created || !created.userId) {
      logInfo('Meghalaya: user creation failed', JSON.stringify(journey))
      return finish(400, ACCESS_DENIED_MESSAGE)
    }
    journey.createAccount = 'success'
    journey.roleAssign = (await assignOrgSignupUserRole(created.userId, user, meghalayaOrgId)) ? 'success' : 'failed'
    journey.profileUpdate = (await updateMeghalayaProfile(user, created.userId)) ? 'success' : 'failed'
    logInfo('Meghalaya: registration journey', JSON.stringify(journey))
    if (journey.roleAssign === 'failed' || journey.profileUpdate === 'failed') {
      return finish(400, ACCESS_DENIED_MESSAGE)
    }
    return finish(200, userSuccessRegistrationMessage)
  } catch (error) {
    logError('Meghalaya: user creation error', JSON.stringify(error))
    return finish(400, ACCESS_DENIED_MESSAGE)
  }
})

/** Indian mobile number from the request body, or '' if it is not one. */
const phoneFrom = (body: { phone?: unknown }) => {
  const phone = String(body?.phone ?? '').trim()
  return /^[6-9]\d{9}$/.test(phone) ? phone : ''
}

meghalayaUserCreation.post('/otp/sendOtp', async (req: Request, res: Response) => {
  const phone = phoneFrom(req.body)
  if (!phone) {
    return res.status(400).json({ message: 'A valid 10-digit mobile number is required', status: 'error' })
  }
  try {
    await sendMsg91Otp(phone)
    return res.status(200).json({ message: `OTP successfully sent on phone ${phone}`, status: 'success' })
  } catch (error) {
    logError('Meghalaya SEND_OTP: error while sending the OTP', JSON.stringify(error))
    return res.status(500).send({ message: `OTP generation fail for phone ${phone}`, status: 'failed' })
  }
})

meghalayaUserCreation.post('/otp/resendOtp', async (req: Request, res: Response) => {
  const phone = phoneFrom(req.body)
  if (!phone) {
    return res.status(400).json({ message: 'A valid 10-digit mobile number is required', status: 'error' })
  }
  try {
    await resendMsg91Otp(phone)
    return res.status(200).json({ message: `OTP successfully re-sent on phone ${phone}`, status: 'success' })
  } catch (error) {
    logError('Meghalaya RESEND_OTP: error while re-sending the OTP', JSON.stringify(error))
    return res.status(500).send({ message: `OTP generation fail for phone ${phone}`, status: 'failed' })
  }
})

meghalayaUserCreation.post('/otp/validateOtp', async (req: Request, res: Response) => {
  const phone = phoneFrom(req.body)
  const otp = String(req.body?.otp ?? '').trim()
  if (!phone || !/^\d{4,8}$/.test(otp)) {
    return res.status(400).json({ message: 'Mandatory parameters phone or otp missing', status: 'error' })
  }
  try {
    const verify = await verifyMsg91Otp(phone, otp)
    if (!verify || verify.data.type !== 'success') {
      return res.status(400).json({ message: 'Phone OTP validation failed try again', status: 'failed' })
    }
    return res.status(200).json({ message: verify.data, status: 'success' })
  } catch (error) {
    logError('Meghalaya VALIDATE_OTP: error while validating the OTP', JSON.stringify(error))
    return res.status(500).send({ message: `OTP validation failed for phone ${phone}`, status: 'failed' })
  }
})
