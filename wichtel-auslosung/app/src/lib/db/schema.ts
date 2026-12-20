import { sqliteTable, integer, text, uniqueIndex, index, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
import { DEFAULT_WEIGHTS, type HistoryWeights } from '../draw/algorithm';

const id = () => integer('id').primaryKey({ autoIncrement: true });
const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

export const users = sqliteTable('users', {
  id: id(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  canAudit: integer('can_audit', { mode: 'boolean' }).notNull().default(false),
  disabledAt: integer('disabled_at', { mode: 'timestamp_ms' }),
  createdAt: createdAt(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(), // SHA-256 des Cookie-Tokens
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
  auditUntil: integer('audit_until', { mode: 'timestamp_ms' }),
  createdAt: createdAt(),
});

/** Person über alle Jahre hinweg – Grundlage der Historie. */
export const people = sqliteTable('people', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').unique(),
  phone: text('phone'),
  createdAt: createdAt(),
});

export const EVENT_STATUS = ['draft', 'drawn', 'notified'] as const;
export type EventStatus = (typeof EVENT_STATUS)[number];

export const DEFAULT_TEMPLATE = `Hallo {{name}},

die Wichtel-Auslosung für „{{event}}“ ist erfolgt. Das Budget liegt bei {{budget}}.

Wen du beschenkst, siehst du hier:
{{link}}

Bitte behalte es für dich.`;

/** Vorlage für neue Events (der Spalten-Default bleibt für bestehende Datenbanken unverändert). */
export const DRAW_TEMPLATE = `Hallo {{name}},

die Wichtel-Auslosung für „{{event}}“ ist erfolgt (Budget: {{budget}}).

Wen du beschenkst – und was sich die Person wünscht – siehst du hier:
{{link}}

Bitte behalte es für dich.`;

export const DEFAULT_WISH_TEMPLATE = `Hallo {{name}},

bald wird für „{{event}}“ gewichtelt (Budget: {{budget}}).

Trag hier deine Wünsche oder Tipps ein – die Person, die dich zieht, bekommt sie zu sehen:
{{link}}

Du kannst sie jederzeit ändern.`;

export const events = sqliteTable('events', {
  id: id(),
  name: text('name').notNull(),
  year: integer('year').notNull(),
  budgetCents: integer('budget_cents').notNull().default(0),
  currency: text('currency').notNull().default('EUR'),
  status: text('status', { enum: EVENT_STATUS }).notNull().default('draft'),
  noTwoCycles: integer('no_two_cycles', { mode: 'boolean' }).notNull().default(false),
  singleCycle: integer('single_cycle', { mode: 'boolean' }).notNull().default(false),
  historyYears: integer('history_years').notNull().default(99), // 99 = ganze Kette
  historyWeights: text('history_weights', { mode: 'json' }).$type<HistoryWeights>().notNull().default(DEFAULT_WEIGHTS),
  /** Verweis auf das Vorjahres-Event (2026 → 2025 → 2024 …). Die Historie folgt dieser Kette. */
  previousEventId: integer('previous_event_id').references((): AnySQLiteColumn => events.id, { onDelete: 'set null' }),
  messageTemplate: text('message_template').notNull().default(DEFAULT_TEMPLATE),
  wishTemplate: text('wish_template').notNull().default(DEFAULT_WISH_TEMPLATE),
  createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

export const participants = sqliteTable(
  'participants',
  {
    id: id(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    personId: integer('person_id')
      .notNull()
      .references(() => people.id),
    budgetCentsOverride: integer('budget_cents_override'),
    wishlist: text('wishlist').notNull().default(''),
    notes: text('notes').notNull().default(''),
    household: text('household'),
    revealTokenHash: text('reveal_token_hash').unique(),
    firstRevealedAt: integer('first_revealed_at', { mode: 'timestamp_ms' }),
    // Wunsch-Phase: eigener Link, über den die Person ihre Wünsche/Tipps einträgt
    wishTokenHash: text('wish_token_hash').unique(),
    // Wunsch-Link verschlüsselt, damit er erneut kopiert werden kann (verrät keine Zuordnung). AAD = wish:<participantId>
    wishTokenEnc: text('wish_token_enc'),
    wishInvitedAt: integer('wish_invited_at', { mode: 'timestamp_ms' }),
    wishInviteError: text('wish_invite_error'),
    wishUpdatedAt: integer('wish_updated_at', { mode: 'timestamp_ms' }),
  },
  (t) => [uniqueIndex('participants_event_person').on(t.eventId, t.personId)],
);

export const exclusions = sqliteTable(
  'exclusions',
  {
    id: id(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    aParticipantId: integer('a_participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    bParticipantId: integer('b_participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
  },
  (t) => [uniqueIndex('exclusions_pair').on(t.eventId, t.aParticipantId, t.bParticipantId)],
);

export const draws = sqliteTable(
  'draws',
  {
    id: id(),
    eventId: integer('event_id')
      .notNull()
      .references(() => events.id, { onDelete: 'cascade' }),
    active: integer('active', { mode: 'boolean' }).notNull().default(true),
    algorithmVersion: text('algorithm_version').notNull(),
    seedEnc: text('seed_enc'), // verschlüsselt: Seed + Klartext-Teilnehmer würden die Ziehung verraten
    phase: text('phase', { enum: ['sampling', 'backtracking'] }).notNull(),
    repeatCount: integer('repeat_count').notNull().default(0),
    // Anzahl Paare aus der Vorjahres-Kette, die beim Losen bekannt waren (null = vor 1.2.1 ausgelost)
    historyPairs: integer('history_pairs'),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('draws_event').on(t.eventId)],
);

export const assignments = sqliteTable(
  'assignments',
  {
    id: id(),
    drawId: integer('draw_id')
      .notNull()
      .references(() => draws.id, { onDelete: 'cascade' }),
    giverParticipantId: integer('giver_participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    receiverEnc: text('receiver_enc').notNull(), // AES-GCM, AAD = drawId:giverId
  },
  (t) => [uniqueIndex('assignments_draw_giver').on(t.drawId, t.giverParticipantId)],
);

export const NOTIFY_STATUS = ['pending', 'sent', 'failed', 'manual_link_generated'] as const;
export const CHANNELS = ['email', 'whatsapp_api', 'wa_me'] as const;
export type Channel = (typeof CHANNELS)[number];

export const notifications = sqliteTable(
  'notifications',
  {
    id: id(),
    drawId: integer('draw_id')
      .notNull()
      .references(() => draws.id, { onDelete: 'cascade' }),
    participantId: integer('participant_id')
      .notNull()
      .references(() => participants.id, { onDelete: 'cascade' }),
    channel: text('channel', { enum: CHANNELS }).notNull(),
    status: text('status', { enum: NOTIFY_STATUS }).notNull().default('pending'),
    error: text('error'),
    providerMessageId: text('provider_message_id'),
    attempts: integer('attempts').notNull().default(0),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [uniqueIndex('notifications_draw_participant').on(t.drawId, t.participantId)],
);

export const auditLog = sqliteTable(
  'audit_log',
  {
    id: id(),
    ts: createdAt(),
    userId: integer('user_id'), // bewusst ohne FK: Log überlebt gelöschte Nutzer/Events
    eventId: integer('event_id'),
    action: text('action').notNull(),
    details: text('details', { mode: 'json' }).$type<Record<string, unknown>>(),
  },
  (t) => [index('audit_event').on(t.eventId)],
);
