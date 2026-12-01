jest.mock('axios')
jest.mock('../utils/logger', () => ({ logError: jest.fn(), logInfo: jest.fn() }))
jest.mock('../utils/env', () => ({
  CONSTANTS: {
    BNRC_USER_DEFAULT_PASSWORD: 'default-pw',
    HTTPS_HOST: 'https://sunbird.test',
    LEARNER_SERVICE_API_BASE: 'https://learner.test',
    MEGHALAYA_ORG_ID: 'org-meghalaya',
    MEGHALAYA_ORG_NAME: 'Meghalaya Health',
    MSG_91_AUTH_KEY_SSO: 'msg91-key',
    MSG_91_TEMPLATE_ID_SEND_OTP_SSO: 'tmpl-1',
    SB_API_KEY: 'sb-api-key',
    SB_EXT_API_BASE_2: 'https://sb-ext.test',
  },
}))

import axios from 'axios'
import { networkError, upstreamOk } from '../test-support/mockAxios'
import { mountRouter } from '../test-support/mountRouter'
import { CONSTANTS } from '../utils/env'
import { ageFromDob, meghalayaSchema, meghalayaUserCreation } from './meghalayaUser'

const mockAxios = axios as unknown as jest.Mock
const agent = () => mountRouter(meghalayaUserCreation)

beforeEach(() => {
  mockAxios.mockReset()
})

function formValues(overrides = {}) {
  return {
    appointedBy: '',
    block: 'Mylliem',
    designation: 'ANM_MEGHALAYA',
    district: 'East Khasi Hills',
    dob: '07/04/1990',
    facilityType: 'Sub Centre',
    facilityName: 'SC Mawlai',
    firstName: 'Ibanri',
    facilityCode: 'IN1710000607',
    lastName: 'Kharkongor',
    phone: 9876543210,
    role: 'In Service',
    roleForInService: 'Public Health Facility',
    serviceType: 'Regular',
    ...overrides,
  }
}

const body = (values = formValues()) => ({ value: { request: { formValues: values } } })
const noUser = upstreamOk({ result: { response: { content: [] } } })
const existingUser = (rootOrgName: string) => upstreamOk({
  result: {
    response: {
      content: [{
        id: 'user-1',
        profileDetails: { profileReq: { personalDetails: { postalAddress: '' }, professionalDetails: [{}] } },
        rootOrgName,
        userId: 'user-1',
      }],
    },
  },
})
/** Every axios call made with the given url fragment. */
const callsTo = (fragment: string) => mockAxios.mock.calls.filter(([req]) => String(req.url).includes(fragment))

describe('meghalayaSchema', () => {
  it('accepts the form the eagle-fusion page sends', () => {
    expect(meghalayaSchema.validate(formValues()).error).toBeUndefined()
  })

  it('rejects non-English names, invalid phones and unknown service types', () => {
    const { error } = meghalayaSchema.validate(
      formValues({ firstName: '1bad', phone: 1234567890, serviceType: 'Temporary' }), { abortEarly: false })
    const messages = (error ? error.details : []).map(d => d.path[0])
    expect(messages).toEqual(expect.arrayContaining(['firstName', 'phone', 'serviceType']))
  })

  it('requires the appointing body for contractual staff only', () => {
    expect(meghalayaSchema.validate(formValues({ serviceType: 'Contractual' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ appointedBy: 'NHM', serviceType: 'Contractual' })).error).toBeUndefined()
    expect(meghalayaSchema.validate(formValues({ appointedBy: 'NHM' })).error).toBeDefined()
  })

  it('checks date of birth and HFR id, and allows the optional fields to be empty', () => {
    expect(meghalayaSchema.validate(formValues({ dob: '31/02/1990' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ dob: '07-04-1990' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ dob: '01/01/2015' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ email: 'a@b.com' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ title: 'Mrs' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ facilityCode: '1234' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ facilityCode: '' })).error).toBeUndefined()
  })

  it('needs no gender, qualification or deployed-from, and drops them when an older page still sends them', () => {
    const { error, value } = meghalayaSchema.validate(
      formValues({ deployedFrom: 'Shillong', gender: 'Male', qualification: 'GNM' }))
    expect(error).toBeUndefined()
    expect(value).not.toHaveProperty('gender')
    expect(value).not.toHaveProperty('qualification')
    expect(value).not.toHaveProperty('deployedFrom')
  })

  it('rejects fields the form never sends', () => {
    expect(meghalayaSchema.validate(formValues({ role: 'Student' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ designation: 'Staff Nurse' })).error).toBeDefined()
    expect(meghalayaSchema.validate(formValues({ extra: 'x' })).error).toBeDefined()
  })
})

describe('ageFromDob', () => {
  it('counts whole years and rejects impossible dates', () => {
    const today = new Date(2026, 10, 30)
    expect(ageFromDob('30/11/2000', today)).toBe(26)
    expect(ageFromDob('01/12/2000', today)).toBe(25)
    expect(ageFromDob('30/02/2000', today)).toBeNaN()
    expect(ageFromDob('30-11-2000', today)).toBeNaN()
  })
})

describe('POST /createUser', () => {
  it('answers 503 while the Meghalaya org is not configured', async () => {
    const saved = CONSTANTS.MEGHALAYA_ORG_ID
    ;(CONSTANTS as { MEGHALAYA_ORG_ID: string }).MEGHALAYA_ORG_ID = ''
    try {
      const res = await agent().post('/createUser').send(body())
      expect(res.status).toBe(503)
      expect(res.body.status).toBe('FAILED')
      expect(mockAxios).not.toHaveBeenCalled()
    } finally {
      ;(CONSTANTS as { MEGHALAYA_ORG_ID: string }).MEGHALAYA_ORG_ID = saved
    }
  })

  it('rejects an invalid form with 400 and the validation message', async () => {
    const res = await agent().post('/createUser').send(body(formValues({ block: '' })))
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/block/i)
    expect(mockAxios).not.toHaveBeenCalled()
  })

  it('creates a new user in the Meghalaya org with the ANM profile', async () => {
    mockAxios
      .mockResolvedValueOnce(noUser)
      .mockResolvedValueOnce(upstreamOk({ result: { userId: 'new-user' } }))
      .mockResolvedValueOnce(upstreamOk({ result: { response: 'SUCCESS' } }))
      .mockResolvedValueOnce(upstreamOk({}))
    const res = await agent().post('/createUser').send(body())
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('SUCCESS')
    const account = callsTo('/user/v3/create')[0][0].data.request
    expect(account.channel).toBe('Meghalaya Health')
    expect(account.firstName).toBe('Ibanri')
    expect(account.lastName).toBe('Kharkongor')
    expect(callsTo('/assign/role')[0][0].data.request.organisationId).toBe('org-meghalaya')
    const update = callsTo('/private/v1/update')[0][0].data.request
    expect(update.firstName).toBe('Ibanri')
    const profile = update.profileDetails.profileReq
    expect(profile.personalDetails).toEqual(expect.objectContaining({
      countryCode: '+91', dob: '07/04/1990', email: '', firstname: 'Ibanri', gender: 'Female', mobile: '9876543210',
      phone: '9876543210', postalAddress: 'India, Meghalaya, East Khasi Hills', primaryEmail: '', surname: 'Kharkongor',
    }))
    expect(profile.academics[0].nameOfQualification).toBe('ANM')
    expect(profile.professionalDetails[0]).toEqual(expect.objectContaining({
      block: 'Mylliem', designation: 'ANM_MEGHALAYA', facilityCode: 'IN1710000607', facilityName: 'SC Mawlai', facilityType: 'Sub Centre',
      name: 'Meghalaya Health', profession: 'Healthcare Worker', qualification: 'ANM', serviceType: 'Regular',
    }))
    expect(profile.professionalDetails[0]).not.toHaveProperty('deployedFrom')
  })

  it('stores Female and ANM even when an older page sends other values', async () => {
    mockAxios
      .mockResolvedValueOnce(noUser)
      .mockResolvedValueOnce(upstreamOk({ result: { userId: 'new-user' } }))
      .mockResolvedValueOnce(upstreamOk({ result: { response: 'SUCCESS' } }))
      .mockResolvedValueOnce(upstreamOk({}))
    const res = await agent().post('/createUser').send(body(formValues({ deployedFrom: 'Tura', gender: 'Male', qualification: 'GNM' })))
    expect(res.status).toBe(200)
    const profile = callsTo('/private/v1/update')[0][0].data.request.profileDetails.profileReq
    expect(profile.personalDetails.gender).toBe('Female')
    expect(profile.academics[0].nameOfQualification).toBe('ANM')
    expect(profile.professionalDetails[0].qualification).toBe('ANM')
    expect(profile.professionalDetails[0]).not.toHaveProperty('deployedFrom')
  })

  it('rejects a registration without a last name', async () => {
    const res = await agent().post('/createUser').send(body(formValues({ lastName: '' })))
    expect(res.status).toBe(400)
    expect(res.body.message).toMatch(/last name/i)
    expect(mockAxios).not.toHaveBeenCalled()
  })

  it('fails when the account cannot be created', async () => {
    mockAxios.mockResolvedValueOnce(noUser).mockRejectedValueOnce(networkError())
    const res = await agent().post('/createUser').send(body())
    expect(res.status).toBe(400)
    expect(res.body.status).toBe('FAILED')
  })

  it('updates the profile of a user already in the Meghalaya org', async () => {
    mockAxios.mockResolvedValueOnce(existingUser('Meghalaya Health')).mockResolvedValueOnce(upstreamOk({}))
    const res = await agent().post('/createUser').send(body())
    expect(res.status).toBe(200)
    expect(callsTo('/user/v3/create')).toHaveLength(0)
    expect(callsTo('/private/v1/update')).toHaveLength(1)
  })

  it('moves an Aastrika user into the Meghalaya org', async () => {
    mockAxios
      .mockResolvedValueOnce(existingUser('aastrika'))
      .mockResolvedValueOnce(upstreamOk({ result: { response: 'success' } }))
      .mockResolvedValueOnce(upstreamOk({}))
      .mockResolvedValueOnce(upstreamOk({ result: { response: 'SUCCESS' } }))
      .mockResolvedValueOnce(upstreamOk({}))
    const res = await agent().post('/createUser').send(body())
    expect(res.status).toBe(200)
    expect(callsTo('/user/v1/migrate')[0][0].data.request.channel).toBe('Meghalaya Health')
  })

  it('refuses a phone that belongs to another state\'s org', async () => {
    mockAxios.mockResolvedValueOnce(existingUser('State Health Society Bihar'))
    const res = await agent().post('/createUser').send(body())
    expect(res.status).toBe(400)
    expect(callsTo('/user/v1/migrate')).toHaveLength(0)
    expect(callsTo('/user/v3/create')).toHaveLength(0)
  })
})

describe('OTP routes', () => {
  it('sends an OTP to +91 and the phone', async () => {
    mockAxios.mockResolvedValue(upstreamOk({}))
    const res = await agent().post('/otp/sendOtp').send({ phone: '9876543210' })
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('success')
    expect(mockAxios).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ mobile: '+919876543210' }) }))
  })

  it('rejects a missing or invalid phone without calling MSG91', async () => {
    for (const route of ['/otp/sendOtp', '/otp/resendOtp']) {
      const res = await agent().post(route).send({ phone: '123' })
      expect(res.status).toBe(400)
    }
    expect(mockAxios).not.toHaveBeenCalled()
  })

  it('returns 500 when MSG91 fails', async () => {
    mockAxios.mockRejectedValue(networkError())
    expect((await agent().post('/otp/sendOtp').send({ phone: '9876543210' })).status).toBe(500)
    expect((await agent().post('/otp/resendOtp').send({ phone: '9876543210' })).status).toBe(500)
  })

  it('validates a correct OTP and rejects a wrong one', async () => {
    mockAxios.mockResolvedValueOnce(upstreamOk({ type: 'success', message: 'OTP verified success' }))
    const ok = await agent().post('/otp/validateOtp').send({ phone: '9876543210', otp: '1234' })
    expect(ok.status).toBe(200)
    expect(ok.body.status).toBe('success')

    mockAxios.mockResolvedValueOnce(upstreamOk({ type: 'error', message: 'OTP not match' }))
    const wrong = await agent().post('/otp/validateOtp').send({ phone: '9876543210', otp: '9999' })
    expect(wrong.status).toBe(400)
  })

  it('rejects a validate request without phone or a numeric OTP', async () => {
    expect((await agent().post('/otp/validateOtp').send({ phone: '9876543210' })).status).toBe(400)
    expect((await agent().post('/otp/validateOtp').send({ phone: '9876543210', otp: 'abcd' })).status).toBe(400)
    expect(mockAxios).not.toHaveBeenCalled()
  })
})
