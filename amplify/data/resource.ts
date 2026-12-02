import { a, defineData, type ClientSchema } from '@aws-amplify/backend';

const schema = a.schema({
  EventYear: a.model({
    year: a.integer().required(),
    title: a.string().required(),
    startDate: a.date().required(),
    endDate: a.date().required(),
    location: a.string(),
    notes: a.string(),
  }).authorization((allow) => [
    allow.authenticated().to(['read']),
    allow.group('CommunityAdmins').to(['create', 'update', 'delete']),
  ]),
  Member: a.model({
    fullName: a.string().required(),
    email: a.email(),
    phone: a.string(),
    dateOfBirth: a.date(),
    household: a.string(),
    notes: a.string(),
    active: a.boolean().default(true),
  }).authorization((allow) => [
    allow.authenticated().to(['read']),
    allow.group('CommunityAdmins').to(['create', 'update', 'delete']),
  ]),
  LedgerEntry: a.model({
    eventYear: a.integer().required(),
    kind: a.enum(['expense', 'income']),
    date: a.date().required(),
    description: a.string().required(),
    category: a.string(),
    amount: a.float().required(),
    paidBy: a.string(),
    notes: a.string(),
  }).authorization((allow) => [
    allow.authenticated().to(['read']),
    allow.group('CommunityAdmins').to(['create', 'update', 'delete']),
  ]),
  ChiwaAssignment: a.model({
    eventYear: a.integer().required(),
    memberId: a.string().required(),
    role: a.string().required(),
    notes: a.string(),
  }).authorization((allow) => [
    allow.authenticated().to(['read']),
    allow.group('CommunityAdmins').to(['create', 'update', 'delete']),
  ]),
  EventActivity: a.model({
    eventYear: a.integer().required(),
    title: a.string().required(),
    dayNumber: a.integer(),
    date: a.date(),
    startTime: a.string(),
    location: a.string(),
    details: a.string(),
    done: a.boolean().default(false),
  }).authorization((allow) => [
    allow.authenticated().to(['read']),
    allow.group('CommunityAdmins').to(['create', 'update', 'delete']),
  ]),
  EventPhoto: a.model({
    eventYear: a.integer().required(),
    dayNumber: a.integer(),
    caption: a.string(),
    fileKey: a.string().required(),
    takenAt: a.datetime(),
  }).authorization((allow) => [
    allow.authenticated().to(['read']),
    allow.group('CommunityAdmins').to(['create', 'update', 'delete']),
  ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});
