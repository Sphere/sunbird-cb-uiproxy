/* eslint-disable */
import axios from 'axios'
import express, { Request, Response } from 'express'
import Joi from 'joi'
import { v4 as uuidv4 } from 'uuid'
import { CONSTANTS } from '../utils/env'
import { logError } from '../utils/logger'
import { logInfo } from '../utils/logger'

const pgPool = new (require('pg')).Pool({
    connectionTimeoutMillis: 10000,  // 10 seconds to establish connection
    database: CONSTANTS.DATA_LAKE_POSTGRES_DATABASE,
    host: CONSTANTS.DATA_LAKE_POSTGRES_HOST,
    idleTimeoutMillis: 30000,        // 30 seconds idle before closing
    max: 20,                          // Max 20 connections in pool
    password: CONSTANTS.DATA_LAKE_POSTGRES_PASSWORD,
    port: CONSTANTS.DATA_LAKE_POSTGRES_PORT,
    statement_timeout: 30000,         // 30 seconds for query execution
    user: CONSTANTS.DATA_LAKE_POSTGRES_USER,
})

// Add error handling for pool
pgPool.on('error', (error) => {
    logError('Unexpected error on idle client in pool', JSON.stringify(error))
})

pgPool.on('connect', () => {
    logInfo('New PostgreSQL connection established')
})

pgPool.on('remove', () => {
    logInfo('PostgreSQL connection removed from pool')
})

import { getDetailsAsPerRole, validRootOrgs } from '../utils/upsmfUtils'
import { API_END_POINTS } from './apiConstants'
export const upsmfUserCreation = express.Router()
const dayjs = require('dayjs')

interface UserDetails {
    courseSelection?: string
    dateOfJoining?: string
    district: string
    email: string
    firstName: string
    facultyType?: string
    hrmsId: string
    instituteName?: string
    instituteType?: string
    lastName: string
    phone: number
    seniorityNumber?: string
    upsmfRegistrationNumber?: string
    facilityName?: string
    facilityCode?: string
    block?: string
    ehrmsNumber?: string
    // tslint:disable-next-line: all
    role: 'Student' | 'Faculty' | 'ANM-UP' | 'Medical Officer-UP',
    regNurseRegMidwifeNumber?: string
    employmentType?: string
    dob?: string
    facilityType?: string
    roleForInService?: 'Government' | 'Private'
    serviceType?: 'Regular' | 'Contractual' | 'Private'

}
const ERHMS_CODE_KEY = 'ERHMS-code'
const GOV_KEY = 'Government'
const serviceSchemaJoi = Joi.object({
    courseSelection: Joi.string()
        .when('role', {
            is: Joi.valid('Student'),
            otherwise: Joi.string().allow('', null).optional(),
            then: Joi.string().required(),
        })
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'Course selection is required for Student and Faculty roles',
        }),
    dateOfJoining: Joi.string()
        .when('role', {
            is: 'Medical Officer-UP',
            otherwise: Joi.string().allow('', null).optional(),
            then: Joi.string().required(),
        })
        .messages({
            'any.required': 'Date of Joining is required for Medical Officer-UP role',
        }),
    district: Joi.string()
        .required()
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'District is required',
        }),

    dob: Joi.string()
        .when('role', {
            is: Joi.valid('ANM-UP'),
            otherwise: Joi.string().allow('', null).optional(),
            then: Joi.string().required().messages({
                'any.required': 'Date of Birth is required for ANM-UP role',
                'string.base': 'Date of Birth must be a string',
            }),
        }),
    email: Joi.string().allow('', null).email().optional(),
    facultyType: Joi.string()
        .when('role', {
            is: 'Faculty',
            otherwise: Joi.string().allow('', null).optional(),
            then: Joi.string().required(),
        })
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'Faculty type is required for Faculty role',
        }),
    firstName: Joi.string()
        .required()
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'First name is required',
        }),

    instituteName: Joi.string()
        .when('role', {
            is: Joi.valid('Student', 'Faculty'),
            otherwise: Joi.string().allow('', null).optional(),
            then: Joi.string().required(),
        })
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'Institute name is required for Student and Faculty roles',
        }),
    instituteType: Joi.string()
        .when('role', {
            // tslint:disable-next-line: all
            is: Joi.valid('Student', 'Faculty'),
            otherwise: Joi.string().allow('', null).optional(),
            then: Joi.string().required(),
        })
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'Institute type is required for Student and Faculty roles',
        }),
    lastName: Joi.string()
        .when('role', {
            is: 'ANM-UP',
            otherwise: Joi.string().required(),
            then: Joi.string().allow('', null).optional(),
        })
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'Last name is required',
        }),

    phone: Joi.number() // Adjusted to validate as a number
        .required()
        .integer()
        .positive()
        .messages({
            // tslint:disable-next-line: all
            'any.required': 'Phone number is required',
            'number.base': 'Phone number must be a number',
            'number.integer': 'Phone number must be an integer',
            'number.positive': 'Phone number must be a positive integer',
        }),
    role: Joi.string()
        .valid('Student', 'Faculty', 'ANM-UP', 'Medical Officer-UP')
        .required()
        .messages({
            // tslint:disable-next-line: all
            'any.only': 'Role must be either Student, Faculty, ANM-UP, or Medical Officer-UP',
            'any.required': 'Role is required',
        }),
    upsmfRegistrationNumber: Joi.string().allow('', null).optional(),
    // ✅ Newly Added Fields

    nursingRegistrationNumber: Joi.string().optional().messages({
        'any.required': 'Nursing Registration Number is required',
    }),

    employmentType: Joi.string().allow('', null).optional(),

    serviceType: Joi.string()
        .when('role', {
            is: 'Medical Officer-UP',
            otherwise: Joi.string()
                .valid('Regular', 'Contractual', 'Private')
                .required()
                .messages({
                    'any.only': 'Service type must be Regular, Contractual, or Private',
                    'any.required': 'Service type is required',
                }),
            then: Joi.string().allow('', null).optional(),
        }),

    hrmsId: Joi.string()
        .when('role', {
            is: 'Medical Officer-UP',
            otherwise: Joi.string()
                .when('roleForInService', {
                    is: GOV_KEY,
                    otherwise: Joi.string().allow('', null).optional(),
                    then: Joi.string().required(),
                })
                .pattern(/^\d{5,8}$/)
                .required()
                .messages({
                    'any.required': 'EHRMS Number is required',
                    'string.pattern.base': 'EHRMS Number must be 5–8 digits',
                }),
            then: Joi.string().allow('', null).optional(),
        }),

    block: Joi.string()
        .when('role', {
            is: 'Medical Officer-UP',
            otherwise: Joi.string()
                .when('roleForInService', {
                    is: GOV_KEY,
                    otherwise: Joi.string().allow('', null).optional(),
                    then: Joi.string().required(),
                })
                .messages({
                    'any.required': 'block is required',
                }),
            then: Joi.string().allow('', null).optional(),
        }),

    facilityCode: Joi.string()
        .when('role', {
            is: 'Medical Officer-UP',
            otherwise: Joi.string()
                .when('roleForInService', {
                    is: GOV_KEY,
                    otherwise: Joi.string().allow('', null).optional(),
                    then: Joi.string().required(),
                })
                .messages({
                    'any.required': 'Facility Code is required',
                }),
            then: Joi.string().allow('', null).optional(),
        }),
    facilityName: Joi.string().optional().messages({
        'any.required': 'Facility name is required',
    }),
    facilityType: Joi.string()
        .when('role', {
            is: 'Medical Officer-UP',
            otherwise: Joi.string()
                .when('roleForInService', {
                    is: GOV_KEY,
                    otherwise: Joi.string().allow('', null).optional(),
                    then: Joi.string().required(),
                })
                .messages({
                    'any.required': 'Facility Type is required',
                }),
            then: Joi.string().allow('', null).optional(),
        }),
    // Government ANMs register from e-HRMS and have no number to type: the form sends ''.
    // The profile stores 'NA' in its place.
    regNurseRegMidwifeNumber: Joi.string().allow('', null).optional().messages({
        'any.required': 'RNRM Number is required',
    }),
    roleForInService: Joi.string().optional().messages({
        'any.required': 'Role for In-Service is required',
    }),

    seniorityNumber: Joi.string().allow('', null).optional(),

})
const registrationSource = 'Self Registration'
const getUserDesignationFromRole = {
    // tslint:disable-next-line: all
    Faculty: 'ANM-Faculty-UP',
    // tslint:disable-next-line: all
    Student: 'ANM-Student-UP',
    // tslint:disable-next-line: all
    'Medical Officer-UP': 'Medical Officer-UP',
}

const standardDob = '01/01/1970'
const accessDeniedMessage = 'Access denied! Please contact admin at help.ekshamata@gmail.com for support.'
// tslint:disable-next-line: all
const userSuccessRegistrationMessage = `Registration Successful! Kindly download e-Kshamata app - <a class="blue" target="_blank" href="https://bit.ly/E-kshamataApp">https://bit.ly/E-kshamataApp</a> and login using your given mobile number using OTP.`;

const indianCountryCode = '+91'
const msg91Headers = {
    // tslint:disable-next-line: all
    accept: 'application/json',
    authkey: CONSTANTS.MSG_91_AUTH_KEY_SSO,
    'content-type': 'application/json',
}

// ---------------------------------------------------------------------------------------------
// e-HRMS (UP ANM) lookup. Government ANMs register from their e-HRMS code: the staff details come
// from up_ehrms_anm (loaded from the UPkSK ANMDetails API by the up-facility-sync job), never from
// what the browser sends. The lookup route is public, so it masks the mobile number and date of
// birth; OTP and createUser read the real values from the table again on the server.
// The mobile number is the one exception: the ANM may type a different number (hers may have changed,
// or e-HRMS may hold none or a shared one). A typed 10-digit number is used for the OTP and the account;
// otherwise the e-HRMS number is.
// ---------------------------------------------------------------------------------------------
const EHRMS_CODE_PATTERN = /^\d{5,8}$/
const EHRMS_SERVICE_TYPES: Record<string, string> = { CONTRACTUAL: 'Contractual', REGULAR: 'Regular' }
/** Titles written before e-HRMS names ("KM POOJA YADAV" = Kumari Pooja Yadav); not part of the name. */
const EHRMS_NAME_TITLES = new Set(['KM', 'KU', 'KUM', 'SMT', 'SHRIMATI', 'MS', 'MRS', 'MISS', 'DR'])
// The phone is not required from e-HRMS: the ANM can type one.
const EHRMS_REQUIRED_FIELDS: Array<keyof EhrmsRecord> = ['name', 'dob', 'serviceType', 'district', 'block', 'facilityType', 'facilityName', 'facilityCode']
const ehrmsNotFoundMessage = 'e-HRMS code not found. Please check the code, or contact admin at help.ekshamata@gmail.com.'
const ehrmsIncompleteMessage = 'Your e-HRMS record is incomplete. Please contact admin at help.ekshamata@gmail.com.'
const ehrmsPhoneRequiredMessage = 'Please enter your 10-digit mobile number.'
const VALID_MOBILE = /^[6-9]\d{9}$/

interface EhrmsRecord {
    ehrmsCode: string
    phone: string
    name: string
    dob: string
    serviceType: string
    district: string
    block: string
    facilityType: string
    facilityName: string
    facilityCode: string
}

const cleanEhrmsText = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim()
const normaliseEhrmsCode = (value: unknown) => String(value ?? '').trim()
const isGovernmentAnm = (user: UserDetails) => user?.role === 'ANM-UP' && user?.roleForInService === GOV_KEY

/** Same split as the registration form: first word = first name, the rest = last name (may be empty). */
const splitEhrmsName = (name: string) => {
    const words = cleanEhrmsText(name).split(' ').filter(Boolean)
    if (words.length > 1 && EHRMS_NAME_TITLES.has(words[0].replace(/\./g, '').toUpperCase())) {
        words.shift()
    }
    const [firstName = '', ...rest] = words
    return { firstName, lastName: rest.join(' ') }
}

const maskPhone = (phone: string) => (phone ? `******${phone.slice(-4)}` : '')
/**
 * The number the ANM typed, if it is a valid mobile number. The masked e-HRMS number the form shows
 * ("******3210", sent to createUser as null) is not one, and means "use the e-HRMS number".
 */
const typedMobile = (phone: unknown) => {
    const value = String(phone ?? '').trim()
    return VALID_MOBILE.test(value) ? value : ''
}
const maskDob = (dob: string) => (dob ? `**/**/${dob.slice(-4)}` : '')

/** Active e-HRMS record for a code, or null. Throws when the database cannot be read. */
const findEhrmsRecord = async (ehrmsCode: string): Promise<EhrmsRecord | null> => {
    if (!EHRMS_CODE_PATTERN.test(ehrmsCode)) return null
    const { rows } = await pgPool.query(
        `SELECT emp_code, mobile_no, name, to_char(dob, 'DD/MM/YYYY') AS dob, type_name, district, block,
                facility_type, facility_name, facility_code
           FROM up_ehrms_anm
          WHERE emp_code = $1 AND is_active`,
        [ehrmsCode]
    )
    if (!rows.length) return null
    const row = rows[0]
    return {
        block: cleanEhrmsText(row.block),
        district: cleanEhrmsText(row.district),
        dob: cleanEhrmsText(row.dob),
        ehrmsCode: cleanEhrmsText(row.emp_code),
        facilityCode: cleanEhrmsText(row.facility_code),
        facilityName: cleanEhrmsText(row.facility_name),
        facilityType: cleanEhrmsText(row.facility_type),
        name: cleanEhrmsText(row.name),
        phone: cleanEhrmsText(row.mobile_no),
        serviceType: EHRMS_SERVICE_TYPES[cleanEhrmsText(row.type_name).toUpperCase()] || '',
    }
}

const missingEhrmsFields = (record: EhrmsRecord) => EHRMS_REQUIRED_FIELDS.filter((field) => !record[field])

/**
 * Phone to send / verify an OTP on. With an e-HRMS code (Government ANM): the number the ANM typed,
 * else the e-HRMS number (shown masked). Without one: the phone from the request, as before.
 */
const resolveOtpPhone = async (body: { hrmsId?: string, phone?: string }): Promise<{ phone: string, masked: boolean, error?: string }> => {
    const ehrmsCode = normaliseEhrmsCode(body?.hrmsId)
    if (!ehrmsCode) return { phone: body?.phone || '', masked: false }
    const record = await findEhrmsRecord(ehrmsCode)
    if (!record) return { phone: '', masked: true, error: ehrmsNotFoundMessage }
    const typed = typedMobile(body?.phone)
    if (typed) return { phone: typed, masked: false }
    if (!record.phone) return { phone: '', masked: true, error: ehrmsPhoneRequiredMessage }
    return { phone: record.phone, masked: true }
}

upsmfUserCreation.post('/ehrms/lookup', async (req: Request, res: Response) => {
    const ehrmsCode = normaliseEhrmsCode(req.body?.ehrmsCode)
    try {
        if (!EHRMS_CODE_PATTERN.test(ehrmsCode)) {
            return res.status(404).json({ status: 'notFound' })
        }
        const record = await findEhrmsRecord(ehrmsCode)
        if (!record) {
            logInfo('EHRMS_LOOKUP: not found', ehrmsCode)
            return res.status(404).json({ status: 'notFound' })
        }
        // No "already registered" block: registering again updates the profile from e-HRMS, or
        // migrates the account if it sits in another UP org (createUser's existing-user path).
        const missingFields = missingEhrmsFields(record)
        return res.status(200).json({
            missingFields,
            record: { ...record, dob: maskDob(record.dob), phone: maskPhone(record.phone) },
            status: missingFields.length ? 'incomplete' : 'found',
        })
    } catch (error) {
        logError('EHRMS_LOOKUP: error', ehrmsCode, error?.message || JSON.stringify(error))
        return res.status(500).json({ status: 'unavailable' })
    }
})

/**
 * Government ANM: replace the staff details in the form with the e-HRMS record (the browser only
 * holds the masked phone and DOB). The record is applied even when it is incomplete, so the
 * registration log names the real person. Returns the message for the user and the reason for the
 * log when the code is unknown or the record is incomplete.
 */
const applyEhrmsRecord = async (userFormDetails: UserDetails): Promise<{ message: string, reason: string } | null> => {
    const ehrmsCode = normaliseEhrmsCode(userFormDetails.hrmsId)
    const record = await findEhrmsRecord(ehrmsCode)
    if (!record) {
        // Nothing real to log beyond the code: drop the masked DOB the browser holds.
        userFormDetails.dob = ''
        return { message: ehrmsNotFoundMessage, reason: `e-HRMS code not found: ${ehrmsCode}` }
    }
    const typed = typedMobile(userFormDetails.phone)
    Object.assign(userFormDetails, {
        ...splitEhrmsName(record.name),
        block: record.block,
        district: record.district,
        dob: record.dob,
        facilityCode: record.facilityCode,
        facilityName: record.facilityName,
        facilityType: record.facilityType,
        hrmsId: record.ehrmsCode,
        // A number the ANM typed wins; else the e-HRMS one.
        phone: (typed || record.phone) ? Number(typed || record.phone) : null,
        // Government ANMs have no nursing registration number on the form: the e-HRMS ID stands in.
        regNurseRegMidwifeNumber: record.ehrmsCode,
        serviceType: record.serviceType,
    })
    const missing = missingEhrmsFields(record)
    if (missing.length) {
        return { message: ehrmsIncompleteMessage, reason: `e-HRMS record incomplete, missing: ${missing.join(', ')}` }
    }
    if (!typed && !record.phone) {
        return { message: ehrmsPhoneRequiredMessage, reason: 'No mobile number: none typed and none in e-HRMS' }
    }
    if (typed && typed !== record.phone) {
        logInfo('EHRMS_CREATE_USER: mobile number typed, differs from e-HRMS', ehrmsCode)
    }
    return null
}

/** ANM-UP may have a one-word name (no last name); other roles keep the old first-name fallback. */
const resolveLastName = (user: UserDetails) =>
    user?.role === 'ANM-UP' ? (user.lastName || '') : (user.lastName || user.firstName)

/** DD/MM/YYYY (the form and e-HRMS format) to YYYY-MM-DD; dayjs would read it as MM/DD. */
const toIsoDate = (dob: string) => {
    const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(dob || '').trim())
    if (match) return `${match[3]}-${match[2]}-${match[1]}`
    const parsed = dayjs(dob)
    return parsed.isValid() ? parsed.format('YYYY-MM-DD') : null
}

upsmfUserCreation.post('/createUser', async (req: Request, res: Response) => {
    const userJourneyStatus = {
        createAccount: 'failed',
        isUserMigrated: false,
        profileUpdate: 'failed',
        registrationSuccessMessage: 'failed',
        roleAssign: 'failed',
        userAlreadyExists: false,
        userExistingOrganisation: 'NA',
        validationStatus: 'success',
        validationStatusFailedReason: 'NA',
    }
    try {
        const userFormDetails = req.body.value.request.formValues
        logInfo('Request body UPSMF', JSON.stringify(userFormDetails))
        if (isGovernmentAnm(userFormDetails)) {
            const ehrmsError = await applyEhrmsRecord(userFormDetails)
            if (ehrmsError) {
                userJourneyStatus.validationStatus = 'failed'
                userJourneyStatus.validationStatusFailedReason = ehrmsError.reason
                await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
                return res.status(400).json({
                    message: ehrmsError.message,
                    status: 'FAILED',
                })
            }
        }
        const phone = userFormDetails.phone
        const preServiceData = userFormDetails
        // tslint:disable-next-line: no-any
        const result: any = serviceSchemaJoi.validate(preServiceData, { abortEarly: false })
        if (result.error) {
            userJourneyStatus.validationStatus = 'failed'
            userJourneyStatus.validationStatusFailedReason = JSON.stringify(result.error.message) || result.error.message
            await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
            return res.status(400).json({
                message: result.error.message,
                status: 'FAILED',
            })
        }
        const isUserExists = await getUserDetails(phone)
        logInfo('User existence check result for phone:', JSON.stringify(isUserExists))
        if (isUserExists.message === 'success' && isUserExists.userDetails) {
            userJourneyStatus.userAlreadyExists = true
            // tslint:disable-next-line: all
            // if (isUserExists.userDetails.rootOrgName == 'Department of Medical Education Education and Training') {
            //     userJourneyStatus.userExistingOrganisation = 'Bihar Nursing Registration Council || Health (Bihar) || Private (Bihar)'
            //     await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
            //     return res.status(200).json({
            //         message: userSuccessRegistrationMessage,
            //         status: 'SUCCESS',
            //     })
            // }
            if (validRootOrgs.includes(isUserExists.userDetails.rootOrgName)) {
                userJourneyStatus.userExistingOrganisation = isUserExists.userDetails.rootOrgName
                const newUserOrg = getDetailsAsPerRole(userFormDetails).orgName
                if (isUserExists.userDetails.rootOrgName !== newUserOrg) {
                    await migrateUserToUpsmf(isUserExists.userDetails, userFormDetails)
                    const roleAssignResponse = await assignRoleToUser(isUserExists.userDetails.id, userFormDetails)
                    userJourneyStatus.roleAssign = roleAssignResponse ? 'success' : 'failed'
                    userJourneyStatus.isUserMigrated = true
                }
                const profileUpdateResponse = await userProfileUpdate(userFormDetails, isUserExists.userDetails.id)
                userJourneyStatus.profileUpdate = profileUpdateResponse ? 'success' : 'failed'
                await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
                return res.status(200).json({
                    message: userSuccessRegistrationMessage,
                    status: 'SUCCESS',
                })
            } else if (isUserExists.userDetails.rootOrgName == 'aastrika' || isUserExists.userDetails.rootOrgName == 'SPhere Team 1') {
                const userMigrationStatus = await migrateUserToUpsmf(isUserExists.userDetails, userFormDetails)
                const assignRoleResponseForAastrikaOrg = await assignRoleToUser(isUserExists.userDetails.id, userFormDetails)
                const profileUpdateResponse = await userProfileUpdate(userFormDetails, isUserExists.userDetails.id)
                userJourneyStatus.profileUpdate = profileUpdateResponse ? 'success' : 'failed'
                userJourneyStatus.isUserMigrated = true
                if (!userMigrationStatus || !assignRoleResponseForAastrikaOrg) {
                    userJourneyStatus.userExistingOrganisation = 'aastrika || SPhere Team 1'
                    await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
                    return res.status(400).json({
                        message: accessDeniedMessage,
                        status: 'FAILED',
                    })
                }
                userJourneyStatus.userExistingOrganisation = 'aastrika'
                await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
                return res.status(200).json({
                    message: userSuccessRegistrationMessage,
                    status: 'SUCCESS',
                })
            }
            userJourneyStatus.userExistingOrganisation = isUserExists.userDetails.rootOrgName
            await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
            return res.status(400).json({
                message: accessDeniedMessage,
                status: 'FAILED',
            })

        } else if (isUserExists.message == 'failed') {
            await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
            return res.status(400).json({
                message: accessDeniedMessage,
                status: 'FAILED',
            })
        }
        // Step 1 Create user
        const createUserResponse = await createUser(userFormDetails)
        if (!createUserResponse.userId) {
            return res.status(400).json({
                message: accessDeniedMessage,
                status: 'FAILED',
                userJourneyStatus,
            })
        }
        logInfo('createUserResponse', JSON.stringify(createUserResponse))
        if (createUserResponse.userId) {
            userJourneyStatus.createAccount = 'success'
        }
        const userId = createUserResponse.userId
        logInfo('userId create user', JSON.stringify(userId))
        // Step 2 Role Assign
        const assignRoleResponse = await assignRoleToUser(userId, userFormDetails)
        if (assignRoleResponse) {
            userJourneyStatus.roleAssign = 'success'
        }
        // Step 3 User Profile Update
        const userProfileUpdateResponse = await userProfileUpdate(userFormDetails, userId)
        logInfo('userProfileUpdateResponse', JSON.stringify(userProfileUpdateResponse))
        if (userProfileUpdateResponse) {
            userJourneyStatus.profileUpdate = 'success'
        }
        // Step 4 Send Success Response Message
        // const sendMessageResponse = await sendRegistrationMessage(phone)
        // if (sendMessageResponse) {
        userJourneyStatus.registrationSuccessMessage = 'success'
        // }
        // Step 4 Insert User Status in Database
        await updateUserStatusInDatabase(userFormDetails, userJourneyStatus)
        logInfo('User Journey Status', JSON.stringify(userJourneyStatus))
        const isUserJourneySucceess = Object.values(userJourneyStatus).some((status) => status === 'failed')
        if (isUserJourneySucceess) {
            return res.status(400).json({
                message: accessDeniedMessage,
                status: 'FAILED',
                userJourneyStatus,
            })
        }
        res.status(200).json({
            message: userSuccessRegistrationMessage,
            status: 'SUCCESS',
            userJourneyStatus,
        })
    } catch (error) {
        logInfo('UPSMF user creation error')
        logInfo('User Journey Status', JSON.stringify(userJourneyStatus))
        logInfo('Error UPSMF', JSON.stringify(error))
        res.status(400).json({
            message: accessDeniedMessage,
            status: 'FAILED',
        })
    }

})
upsmfUserCreation.post('/otp/sendOtp', async (req, res) => {
    let phone = req.body.phone || ''
    let shownPhone = phone
    try {
        logInfo('Entered into Send OTP for BNRC >>>>>')
        logInfo('User request body send otp', JSON.stringify(req.body))
        const otpPhone = await resolveOtpPhone(req.body)
        if (otpPhone.error) {
            return res.status(400).json({ message: otpPhone.error, status: 'error' })
        }
        phone = otpPhone.phone
        shownPhone = otpPhone.masked ? maskPhone(phone) : phone
        if (!phone) {
            return res.status(400).json({
                message: 'Mandatory parameters phone missing',
                status: 'error',
            })
        }
        await axios({
            headers: msg91Headers,
            params: {
                mobile: `${indianCountryCode}${phone}`,
                template_id: CONSTANTS.MSG_91_TEMPLATE_ID_SEND_OTP_SSO,
            },

            method: 'POST',
            url: API_END_POINTS.msg91SendOtp,
        })
        logInfo('SEND_OTP: OTP sent successfully for UPSMF', JSON.stringify(req.body))
        return res.status(200).json({
            message: `OTP successfully sent on phone ${shownPhone}`,
            status: 'success',
        })
    } catch (error) {
        logError('SEND_OTP: Error while send OTP for UPSMF', JSON.stringify(error))
        return res.status(500).send({
            message: `OTP generation fail for phone ${shownPhone}`,
            status: 'failed',
        })
    }
})
upsmfUserCreation.post('/otp/resendOtp', async (req, res) => {
    let phone = req.body.phone || ''
    let shownPhone = phone
    try {
        logInfo('Entered into Re-Send OTP for UPSMF >>>>>', req.body)
        const otpPhone = await resolveOtpPhone(req.body)
        if (otpPhone.error) {
            return res.status(400).json({ message: otpPhone.error, status: 'error' })
        }
        phone = otpPhone.phone
        shownPhone = otpPhone.masked ? maskPhone(phone) : phone
        if (!phone) {
            return res.status(400).json({
                message: 'Mandatory parameters phone missing',
                status: 'error',
            })
        }
        logInfo('SSO Resend OTP through phone', shownPhone)
        await axios({
            headers: msg91Headers,
            params: {
                mobile: `${indianCountryCode}${phone}`,
                retrytype: 'text',
            },

            method: 'POST',
            url: API_END_POINTS.msg91ResendOtp,
        })
        return res.status(200).json({
            message: `OTP successfully re-sent on phone ${shownPhone}`,
            status: 'success',
        })
    } catch (error) {
        return res.status(500).send({
            message: `OTP generation fail for phone ${shownPhone}`,
            status: 'failed',
        })
    }
})
upsmfUserCreation.post('/otp/validateOtp', async (req, res) => {
    const { otp } = req.body
    let phone = req.body.phone
    let shownPhone = phone
    try {
        logInfo('VALIDATE_OTP: User request body validate otp', JSON.stringify(req.body))
        const otpPhone = await resolveOtpPhone(req.body)
        if (otpPhone.error) {
            return res.status(400).json({ message: otpPhone.error, status: 'error' })
        }
        phone = otpPhone.phone
        shownPhone = otpPhone.masked ? maskPhone(phone) : phone
        if (!phone || !otp) {
            return res.status(400).json({
                message: 'Mandatory parameters phone or otp missing',
                status: 'error',
            })
        }
        const verifyOtpResponse = await axios({
            headers: msg91Headers,
            method: 'GET',
            params: {
                mobile: `${indianCountryCode}${phone}`,
                otp,
            },

            url: API_END_POINTS.msg91VerifyOtp,
        })

        if (verifyOtpResponse.data.type !== 'success') {
            return res.status(400).json({
                message: 'Phone OTP validation failed try again',
                status: 'failed',
            })
        }
        logInfo('VALIDATE_OTP: OTP validated successfully for UPSMF', JSON.stringify(req.body))
        return res.status(200).json({
            message: verifyOtpResponse.data,
            status: 'success',
        })
    } catch (error) {
        logError('VALIDATE_OTP: Error while validate OTP for UPSMF', JSON.stringify(error))
        return res.status(500).send({
            message: `OTP validation failed for phone ${shownPhone}`,
            status: 'failed',
        })
    }
})
// const sendRegistrationMessage = async (phone: number) => {
//     try {
//         const messageBody = {
//             recipients: [
//                 {
//                     mobiles: `91${phone}`,
//                 },
//             ],
//             template_id: CONSTANTS.BNRC_MSG91_TEMPLATE_ID,

//         }
//         const sendMessageResponse = await axios({
//             data: messageBody,
//             headers: {
//                 authkey: CONSTANTS.MSG_91_AUTH_KEY_SSO,
//                 'content-type': 'application/JSON',
//             },
//             method: 'post',
//             url: 'https://control.msg91.com/api/v5/flow/',
//         })
//         if (sendMessageResponse.data.type == 'success') {
//             return true
//         }
//         return false
//     } catch (error) {
//         logError('Error while sending message to user', JSON.stringify(error))
//         return false
//     }
// }
const getUserDetails = async (phone: number) => {
    try {
        const userDetails = await axios({
            data: {
                request: {
                    filters: {
                        phone: phone.toString(),
                    },
                },
            },
            headers: {
                Authorization: CONSTANTS.SB_API_KEY,
                'Content-Type': 'application/json',
            },
            method: 'POST',
            url: API_END_POINTS.userSearch,
        })
        // tslint:disable-next-line: all
        if (userDetails.data.result.response.content.length > 0) return { message: 'success', userDetails: userDetails.data.result.response.content[0] }
        return { message: 'success', userDetails: '' }
    } catch (error) {
        logError('Error while user search', JSON.stringify(error))
        return { message: 'failed' }
    }

}

const createUser = async (userDetails: UserDetails) => {
    try {
        logInfo('Create user upsmf body', JSON.stringify(userDetails))
        const userChannel = getDetailsAsPerRole(userDetails).orgName
        const userCreationData = {
            request: {
                channel: userChannel,
                firstName: userDetails.firstName,
                lastName: resolveLastName(userDetails),
                password: CONSTANTS.BNRC_USER_DEFAULT_PASSWORD,
                phone: JSON.stringify(userDetails.phone),
            },
        }
        const userCreationResponse = await axios({
            data: userCreationData,
            headers: {
                authorization: CONSTANTS.SB_API_KEY,
            },

            method: 'POST',
            url: API_END_POINTS.httpsCreateUser,
        })
        if (userCreationResponse.data.result.userId) {
            return {
                message: 'success',
                userId: userCreationResponse.data.result.userId,
            }
        }
    } catch (error) {
        logError('Error while user creation', JSON.stringify(error))
        return {
            message: 'failed',
            userId: '',
        }
    }
}
const assignRoleToUser = async (userId: string, userDetails: UserDetails) => {
    try {
        const userOrgId = getDetailsAsPerRole(userDetails).orgId
        const userRoleAssignData = {
            request: {
                organisationId: userOrgId,
                roles: ['PUBLIC'],
                userId,
            },
        }
        const roleAssignResponse = await axios({
            data: userRoleAssignData,
            headers: {
                authorization: CONSTANTS.SB_API_KEY,
            },
            method: 'POST',
            url: API_END_POINTS.assignRole,
        })
        if (roleAssignResponse.data.result.response == 'SUCCESS') {
            return true
        }
    } catch (error) {
        logError('Error while assigning user role', JSON.stringify(error))
        return false
    }
}
// tslint:disable-next-line: all
const userProfileUpdate = async (user: UserDetails, userId: string) => {
    try {
        let userProfileUpdateData = {
            request: {
                firstName: user.firstName,
                lastName: resolveLastName(user),
                profileDetails: {
                    preferences: {
                        language: 'hi',
                    },
                    profileReq: {
                        academics: [
                            {
                                nameOfInstitute: '',
                                nameOfQualification: '',
                                type: 'GRADUATE',
                                yearOfPassing: '',
                            },
                        ],
                        id: userId,
                        personalDetails: {
                            dob: standardDob,
                            email: '',
                            firstname: '',
                            gender: '',
                            knownLanguages: [],
                            mobile: '',
                            postalAddress: `India, Uttar Pradesh, Lucknow`,
                            regNurseRegMidwifeNumber: 'NA',
                            registrationSource,
                            surname: '',

                        },
                        professionalDetails: [
                            {
                                [ERHMS_CODE_KEY]: '',
                                block: user?.block || '',
                                completePostalAddress: '',
                                designation: 'ANM-Student-UP',
                                doj: '',
                                facilityCode: '',
                                facilityName: '',
                                facilityType: '',
                                facultyType: '',
                                instituteName: '',
                                instituteType: '',
                                name: getDetailsAsPerRole(user).orgName,
                                nameOther: '',
                                orgType: 'Government',
                                profession: 'Nurse',
                                professionOtherSpecify: '',
                                qualification: '',
                                roleForInService: '',
                                serviceType: user?.serviceType || '',
                                upsmfRegistrationNumber: '',
                            },

                        ],
                        userId,
                    },
                },
                userId,
            },
        }
        if (user.role == 'Student') {
            userProfileUpdateData = {
                request: {
                    firstName: user.firstName,
                    lastName: resolveLastName(user),
                    profileDetails: {
                        preferences: {
                            language: 'hi',
                        },
                        profileReq: {
                            academics: [
                                {
                                    nameOfInstitute: user.instituteName,
                                    nameOfQualification: user.courseSelection,
                                    type: user.instituteType,
                                    yearOfPassing: '',
                                },
                            ],
                            id: userId,
                            personalDetails: {
                                dob: user?.dob,
                                email: user.email,
                                firstname: user.firstName,
                                gender: '',
                                knownLanguages: [],
                                mobile: JSON.stringify(user.phone),
                                postalAddress: `India, Uttar Pradesh, ${user.district}`,
                                regNurseRegMidwifeNumber: user?.regNurseRegMidwifeNumber || 'NA',
                                registrationSource,
                                surname: resolveLastName(user),
                            },
                            professionalDetails: [
                                {
                                    [ERHMS_CODE_KEY]: user?.hrmsId || '',
                                    block: user?.block || '',
                                    completePostalAddress: '',
                                    designation: 'ANM-Student-UP',
                                    doj: '',
                                    facilityCode: user?.facilityCode || '',
                                    facilityName: user?.facilityName || '',
                                    facilityType: user?.facilityType || '',
                                    facultyType: '',
                                    instituteName: user?.instituteName || '',
                                    instituteType: user?.instituteType || '',
                                    name: getDetailsAsPerRole(user).orgName,
                                    nameOther: '',
                                    orgType: 'Government',
                                    profession: 'Student',
                                    professionOtherSpecify: '',
                                    qualification: user?.courseSelection,
                                    roleForInService: user?.roleForInService || '',
                                    serviceType: user?.serviceType || '',
                                    upsmfRegistrationNumber: user?.upsmfRegistrationNumber,
                                },

                            ],
                            userId,
                        },
                    },
                    userId,
                },
            }
        }
        if (user.role == 'Faculty') {
            userProfileUpdateData = {
                request: {
                    firstName: user.firstName,
                    lastName: resolveLastName(user),
                    profileDetails: {
                        preferences: {
                            language: 'hi',
                        },
                        profileReq: {
                            academics: [
                                {
                                    nameOfInstitute: '',
                                    nameOfQualification: '',
                                    type: 'GRADUATE',
                                    yearOfPassing: '',
                                },
                            ],
                            id: `${userId}`,
                            personalDetails: {
                                dob: user?.dob,
                                email: user.email,
                                firstname: user.firstName,
                                gender: '',
                                knownLanguages: [],
                                mobile: JSON.stringify(user.phone),
                                postalAddress: `India, Uttar Pradesh, ${user.district}`,
                                regNurseRegMidwifeNumber: user?.regNurseRegMidwifeNumber || 'NA',
                                registrationSource,
                                surname: resolveLastName(user),

                            },
                            professionalDetails: [
                                {
                                    [ERHMS_CODE_KEY]: user?.hrmsId || '',
                                    block: user?.block || '',
                                    completePostalAddress: '',
                                    designation: 'ANM-Faculty-UP',
                                    doj: '',
                                    facilityCode: user?.facilityCode || '',
                                    facilityName: user?.facilityName || '',
                                    facilityType: user?.facilityType || '',
                                    facultyType: user?.facultyType,
                                    instituteName: user?.instituteName || '',
                                    instituteType: user?.instituteType || '',
                                    name: getDetailsAsPerRole(user).orgName,
                                    nameOther: '',
                                    orgType: 'Government',
                                    profession: 'Faculty',
                                    professionOtherSpecify: '',
                                    qualification: user.courseSelection,
                                    roleForInService: user?.roleForInService || '',
                                    serviceType: user?.serviceType || '',
                                    upsmfRegistrationNumber: user?.upsmfRegistrationNumber,
                                },

                            ],
                            userId: `${userId}`,
                        },
                    },
                    userId: `${userId}`,
                },
            }
        }
        if (user.role == 'ANM-UP') {
            userProfileUpdateData = {
                request: {
                    firstName: user.firstName,
                    lastName: resolveLastName(user),
                    profileDetails: {
                        preferences: {
                            language: 'hi',
                        },
                        profileReq: {
                            academics: [
                                {
                                    nameOfInstitute: user.instituteName,
                                    nameOfQualification: user.courseSelection,
                                    type: user.instituteType,
                                    yearOfPassing: '',
                                },
                            ],
                            id: userId,
                            personalDetails: {
                                dob: user?.dob,
                                email: user.email,
                                firstname: user.firstName,
                                gender: '',
                                knownLanguages: [],
                                mobile: JSON.stringify(user.phone),
                                postalAddress: `India, Uttar Pradesh, ${user.district}`,
                                regNurseRegMidwifeNumber: user?.regNurseRegMidwifeNumber || 'NA',
                                registrationSource,
                                surname: resolveLastName(user),
                            },
                            professionalDetails: [
                                {
                                    [ERHMS_CODE_KEY]: user?.hrmsId || '',
                                    block: user?.block || '',
                                    completePostalAddress: '',
                                    designation: getDetailsAsPerRole(user).designation,
                                    doj: '',
                                    facilityCode: user?.facilityCode || '',
                                    facilityName: user?.facilityName || '',
                                    facilityType: user?.facilityType || '',
                                    facultyType: user?.facultyType || '',
                                    instituteName: '',
                                    instituteType: '',
                                    name: getDetailsAsPerRole(user).orgName,
                                    nameOther: '',
                                    orgType: 'Government',
                                    profession: 'ANM_UP',
                                    professionOtherSpecify: '',
                                    qualification: '',
                                    roleForInService: user?.roleForInService || '',
                                    serviceType: user?.serviceType || '',
                                    upsmfRegistrationNumber: user?.upsmfRegistrationNumber,
                                },

                            ],
                            userId,
                        },
                    },
                    userId,
                },
            }
        }
        if (user.role == 'Medical Officer-UP') {
            userProfileUpdateData = {
                request: {
                    firstName: user.firstName,
                    lastName: resolveLastName(user),
                    profileDetails: {
                        preferences: {
                            language: 'hi',
                        },
                        profileReq: {
                            academics: [
                                {
                                    nameOfInstitute: '',
                                    nameOfQualification: '',
                                    type: 'GRADUATE',
                                    yearOfPassing: '',
                                },
                            ],
                            id: userId,
                            personalDetails: {
                                dob: user?.dob,
                                email: user.email,
                                firstname: user.firstName,
                                gender: '',
                                knownLanguages: [],
                                mobile: JSON.stringify(user.phone),
                                postalAddress: `India, Uttar Pradesh, ${user.district}`,
                                regNurseRegMidwifeNumber: 'NA',
                                registrationSource,
                                surname: resolveLastName(user),
                            },
                            professionalDetails: [
                                {
                                    [ERHMS_CODE_KEY]: user?.hrmsId || '',
                                    block: user?.block || '',
                                    completePostalAddress: '',
                                    designation: 'Medical Officer-UP',
                                    doj: user?.dateOfJoining || '',
                                    facilityCode: user?.facilityCode || '',
                                    facilityName: user?.facilityName || '',
                                    facilityType: user?.facilityType || '',
                                    facultyType: '',
                                    instituteName: '',
                                    instituteType: '',
                                    name: getDetailsAsPerRole(user).orgName,
                                    nameOther: '',
                                    orgType: 'Government',
                                    profession: 'Healthcare Worker',
                                    professionOtherSpecify: '',
                                    qualification: '',
                                    roleForInService: user?.roleForInService || '',
                                    serviceType: user?.serviceType || '',
                                    upsmfRegistrationNumber: '',
                                },

                            ],
                            userId,
                        },
                    },
                    userId,
                },
            }
        }
        await axios({
            data: userProfileUpdateData,
            headers: {
                authorization: CONSTANTS.SB_API_KEY,
            },
            method: 'PATCH',
            url: API_END_POINTS.httpsProfileUpdate,
        })
        return true
    } catch (error) {
        logError('Error while user profile update', JSON.stringify(error))
        return false
    }
}
const updateUserStatusInDatabase = async (userDetails: UserDetails, userJourneyStatus) => {
    const userDetailedStructure = {
        [ERHMS_CODE_KEY]: userDetails.hrmsId || '',
        block: userDetails?.block || '',
        courseSelection: userDetails.courseSelection || '',
        createdOn: new Date(),
        dateOfJoining: userDetails?.dateOfJoining || null,
        designation: getDetailsAsPerRole(userDetails).designation || '',
        district: userDetails.district || '',
        dob: userDetails?.dob ? toIsoDate(userDetails.dob) : null,
        email: userDetails.email || '',
        facilityCode: userDetails?.facilityCode || '',
        facilityName: userDetails?.facilityName || '',
        facilityType: userDetails.facilityType || '',
        facultyType: userDetails.facultyType || '',
        firstName: userDetails.firstName || '',
        hrmsId: userDetails.hrmsId || '',
        instituteName: userDetails.instituteName || '',
        instituteType: userDetails.instituteType || '',
        lastName: userDetails.lastName || '',
        organisationId: getDetailsAsPerRole(userDetails).orgId,
        organisationName: getDetailsAsPerRole(userDetails).orgName,
        phone: String(userDetails.phone || ''),
        regNurseRegMidwifeNumber: userDetails?.regNurseRegMidwifeNumber || 'NA',
        registrationSource: 'Self Registration',
        role: userDetails.role || '',
        roleForInService: userDetails?.roleForInService || '',
        seniorityNumber: userDetails?.seniorityNumber || '',
        serviceType: userDetails?.serviceType || '',
        upsmfRegistrationNumber: userDetails.upsmfRegistrationNumber || '',
        ...userJourneyStatus,
    }

    try {
        // Insert into PostgreSQL
        const postgresQuery = `INSERT INTO upsmf_registration_data (
          unique_id, block, course_selection, create_account, created_on, date_of_joining, designation, district, dob, email,
          erhms_code, facility_code, facility_name, facility_type, faculty_type, first_name, hrms_id,
          institute_name, institute_type, is_user_migrated, last_name, organisation_id, organisation_name,
          phone, profile_update, registration_source, registration_success_message,
          regnurseregmidwifenumber, role, role_assign, roleforinservice, seniority_number, service_type,
          upsmf_registration_number, user_already_exists, user_existing_organisation,
          validation_status, validation_status_failed_reason, etl_updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39)
        ON CONFLICT (unique_id) DO NOTHING`

        const uniqueId = uuidv4()
        const postgresParams = [
            uniqueId,                                          // $1 unique_id
            userDetailedStructure.block,                       // $2 block
            userDetailedStructure.courseSelection,            // $3 course_selection
            userDetailedStructure.createAccount || '',        // $4 create_account
            userDetailedStructure.createdOn,                  // $5 created_on
            userDetailedStructure.dateOfJoining,              // $6 date_of_joining
            userDetailedStructure.designation,                // $7 designation
            userDetailedStructure.district,                   // $8 district
            userDetailedStructure.dob,                        // $9 dob (string in 'YYYY-MM-DD' format or null)
            userDetailedStructure.email,                      // $10 email
            userDetailedStructure[ERHMS_CODE_KEY],            // $11 erhms_code
            userDetailedStructure.facilityCode,               // $12 facility_code
            userDetailedStructure.facilityName,               // $13 facility_name
            userDetailedStructure.facilityType,               // $14 facility_type
            userDetailedStructure.facultyType,                // $15 faculty_type
            userDetailedStructure.firstName,                  // $16 first_name
            userDetailedStructure.hrmsId,                     // $17 hrms_id
            userDetailedStructure.instituteName,              // $18 institute_name
            userDetailedStructure.instituteType,              // $19 institute_type
            String(Boolean(userDetailedStructure.isUserMigrated)), // $20 is_user_migrated
            userDetailedStructure.lastName,                   // $21 last_name
            userDetailedStructure.organisationId,             // $22 organisation_id
            userDetailedStructure.organisationName,           // $23 organisation_name
            userDetailedStructure.phone,                      // $24 phone
            userDetailedStructure.profileUpdate || '',        // $25 profile_update
            userDetailedStructure.registrationSource,         // $26 registration_source
            userDetailedStructure.registrationSuccessMessage || '', // $27 registration_success_message
            userDetailedStructure.regNurseRegMidwifeNumber,   // $28 regnurseregmidwifenumber
            userDetailedStructure.role,                       // $29 role
            userDetailedStructure.roleAssign || '',           // $30 role_assign
            userDetailedStructure.roleForInService,           // $31 roleforinservice
            userDetailedStructure.seniorityNumber,            // $32 seniority_number
            userDetailedStructure.serviceType,                // $33 service_type
            userDetailedStructure.upsmfRegistrationNumber,    // $34 upsmf_registration_number
            String(Boolean(userDetailedStructure.userAlreadyExists)), // $35 user_already_exists
            userDetailedStructure.userExistingOrganisation || '', // $36 user_existing_organisation
            userDetailedStructure.validationStatus || '',     // $37 validation_status
            userDetailedStructure.validationStatusFailedReason || '', // $38 validation_status_failed_reason
            new Date(),                                        // $39 etl_updated_at
        ]

        // Ids only: the row holds phone numbers and dates of birth, which must not go to the logs.
        logInfo('PostgreSQL insert UPSMF registration', JSON.stringify({ hrmsId: userDetailedStructure.hrmsId, role: userDetailedStructure.role, uniqueId }))

        const maxRetries = 2
        let retryCount = 0

        while (retryCount < maxRetries) {
            try {
                logInfo(`PostgreSQL insert attempt ${retryCount + 1}/${maxRetries}`, userDetailedStructure.organisationId)
                const result = await pgPool.query(postgresQuery, postgresParams)
                logInfo('PostgreSQL insert successful for UPSMF registration', JSON.stringify({ organisationId: userDetailedStructure.organisationId, result }))
                return true
            } catch (queryError) {
                retryCount++
                logError(`PostgreSQL insert error (attempt ${retryCount}/${maxRetries})`, JSON.stringify({
                    code: queryError.code,
                    column: queryError.column,
                    detail: queryError.detail,
                    fullError: queryError,
                    message: queryError.message,
                    table: queryError.table,
                }))

                if (retryCount >= maxRetries) {
                    logError('PostgreSQL insert failed after max retries', JSON.stringify({
                        code: queryError.code,
                        detail: queryError.detail,
                        message: queryError.message,
                    }))
                    return false
                }

                // Wait before retry (1s, 2s)
                const waitTime = retryCount * 1000
                logInfo(`Retrying PostgreSQL insert in ${waitTime}ms`)
                await new Promise((resolve) => setTimeout(resolve, waitTime))
            }
        }

        return false
    } catch (error) {
        logError('Cassandra/PostgreSQL insert error', JSON.stringify({
            code: error.code,
            detail: error.detail,
            fullError: error,
            message: error.message,
        }))
        return false
    }
}

const migrateUserToUpsmf = async (userDetails, userFormDetails) => {
    try {
        const migrateUserData = {
            request: {
                channel: getDetailsAsPerRole(userFormDetails).orgName,
                forceMigration: true,
                notifyMigration: false,
                softDeleteOldOrg: true,
                userId: userDetails.id,
            },
        }
        const migrateUserResponse = await axios({
            data: migrateUserData,
            headers: {
                'X-Authenticated-User-Token': '',
                authorization: CONSTANTS.SB_API_KEY,
            },
            method: 'PATCH',
            url: API_END_POINTS.migrateUser,
        })
        const userProfileDetails = userDetails.profileDetails
        const updatedProfessionalDetails = { ...userProfileDetails.profileReq.professionalDetails[0], ...userFormDetails }
        userProfileDetails.profileReq.professionalDetails[0] = updatedProfessionalDetails
        userProfileDetails.profileReq.personalDetails.postalAddress = `India, Uttar Pradesh, ${userFormDetails.district}`
        userProfileDetails.profileReq.professionalDetails[0].designation = getUserDesignationFromRole[userFormDetails.role]
        const userProfileUpdateBody = {
            request: {
                profileDetails: userProfileDetails,
                userId: userDetails.id,
            },
        }
        await axios({
            data: userProfileUpdateBody,
            headers: {
                authorization: CONSTANTS.SB_API_KEY,
            },
            method: 'PATCH',
            url: API_END_POINTS.httpsProfileUpdate,
        })
        if (migrateUserResponse.data.result.response == 'success') {
            return true
        }
    } catch (error) {
        logError('Error while migrating user to UPSMF org', JSON.stringify(error))
        return false
    }
}
