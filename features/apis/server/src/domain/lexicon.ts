/**
 * What the deterministic extractor knows about language, and about software.
 *
 * Two separate ideas live here, and the second is the one that matters.
 *
 * SIGNALS map phrases to capabilities. On their own that is keyword matching,
 * and keyword matching is exactly what the brief said not to build.
 *
 * IMPLICATIONS are what lift it: they encode that certain capabilities drag
 * others in behind them whether or not the founder mentioned them. Nobody
 * writes "I need a database" in their pitch, but a product that stores resumes
 * needs one, and an engine that only returns what was literally said is not
 * reasoning about the idea - it is echoing it. The spec's own example makes
 * the point: the idea never says "Database", "Analytics" or "Notifications",
 * yet all three belong in the extracted list.
 *
 * Everything here is inspectable and testable, which is the trade for not
 * being a black box.
 */
import type { CapabilityId } from '@vwp/shared';

export interface Signal {
  /** Matched as a whole word / phrase, case-insensitive. */
  phrase: string;
  /** Multi-word and unambiguous phrases should score higher. */
  weight: number;
}

const s = (phrase: string, weight = 1): Signal => ({ phrase, weight });

export const SIGNALS: Partial<Record<CapabilityId, Signal[]>> = {
  auth: [
    s('sign in', 2), s('sign up', 2), s('signup', 2), s('login', 2), s('log in', 2),
    s('authentication', 3), s('authenticate', 2), s('user account', 3), s('accounts', 1),
    s('register', 1.5), s('registration', 1.5), s('sso', 3), s('single sign on', 3),
    s('oauth', 3), s('social login', 3), s('roles', 1.5), s('permissions', 2),
    s('multi tenant', 2.5), s('organisation', 1.5), s('organization', 1.5),
    s('profile', 1), s('onboarding', 1),
  ],
  payments: [
    s('payment', 3), s('pay', 1.5), s('checkout', 3), s('card', 1.5), s('billing', 2.5),
    s('charge', 1.5), s('purchase', 2), s('buy', 1.5), s('sell', 1.5), s('transaction', 2),
    s('invoice', 2.5), s('upi', 3), s('wallet', 2), s('payout', 2.5), s('refund', 2),
    s('monetise', 2), s('monetize', 2), s('paid plan', 2.5), s('premium', 1.5),
    s('marketplace', 1.5), s('commission', 2),
  ],
  subscriptions: [
    s('subscription', 3), s('subscribe', 2), s('recurring', 2.5), s('monthly plan', 3),
    s('saas', 1.5), s('tier', 1.5), s('pricing plan', 3), s('membership', 2.5),
    s('free trial', 2), s('per seat', 2.5), s('renewal', 2),
  ],
  database: [
    s('database', 3), s('store data', 3), s('save', 1), s('records', 1.5),
    s('crud', 2.5), s('persist', 2), s('schema', 2), s('postgres', 3), s('sql', 2),
    s('data model', 2.5), s('history', 1),
  ],
  storage: [
    s('storage', 3), s('store files', 3), s('bucket', 2.5), s('cdn', 2),
    s('images', 1.5), s('photos', 1.5), s('media', 1.5), s('documents', 1.5),
    s('attachments', 2), s('assets', 1.5),
  ],
  file_upload: [
    s('upload', 3), s('uploads', 3), s('attach', 2), s('drag and drop', 2.5),
    s('resume upload', 3), s('cv upload', 3), s('import file', 2.5),
    s('submit document', 2.5), s('share files', 2.5),
  ],
  email: [
    s('email', 3), s('e-mail', 3), s('inbox', 1.5), s('newsletter', 2.5),
    s('confirmation email', 3), s('welcome email', 3), s('password reset', 2.5),
    s('receipt', 2), s('digest', 2), s('reminder email', 3),
  ],
  sms: [
    s('sms', 3), s('text message', 3), s('otp', 3), s('one time password', 3),
    s('phone verification', 3), s('whatsapp', 2.5), s('mobile number', 2),
  ],
  push_notifications: [
    s('push notification', 3), s('push', 1.5), s('alert users', 2.5),
    s('mobile notification', 3), s('re-engage', 2),
  ],
  in_app_notifications: [
    s('notification', 2), s('notifications', 2), s('notification centre', 3),
    s('notification center', 3), s('activity feed', 2.5), s('inbox', 1.5),
    s('notify', 2), s('remind', 1.5),
  ],
  llm: [
    s('ai', 2), s('artificial intelligence', 3), s('llm', 3), s('gpt', 3),
    s('chatbot', 3), s('chat bot', 3), s('assistant', 2), s('summarise', 2.5),
    s('summarize', 2.5), s('generate text', 3), s('evaluate', 1.5), s('score', 1.5),
    s('analyse', 1.5), s('analyze', 1.5), s('classify', 2), s('extract', 1.5),
    s('natural language', 3), s('copilot', 2.5), s('agent', 1.5), s('prompt', 2),
    s('recommendation', 1.5), s('personalise', 2), s('personalize', 2),
  ],
  embeddings: [
    s('embedding', 3), s('semantic search', 3), s('similarity', 2.5),
    s('vector', 2.5), s('rag', 3), s('retrieval augmented', 3),
  ],
  vector_search: [
    s('vector database', 3), s('vector search', 3), s('semantic search', 2.5),
    s('rag', 2.5), s('knowledge base', 2), s('document search', 2.5),
  ],
  speech_to_text: [
    s('transcribe', 3), s('transcription', 3), s('speech to text', 3),
    s('voice input', 2.5), s('subtitles', 2.5), s('captions', 2.5),
    s('recorded call', 2), s('meeting notes', 2.5), s('dictation', 3),
  ],
  text_to_speech: [
    s('text to speech', 3), s('voice over', 3), s('narration', 2.5),
    s('read aloud', 3), s('synthetic voice', 3), s('voice agent', 2.5),
  ],
  image_generation: [
    s('generate image', 3), s('image generation', 3), s('ai art', 3),
    s('thumbnail generation', 2.5), s('avatar generation', 2.5),
  ],
  vision_ocr: [
    s('ocr', 3), s('scan document', 3), s('read receipt', 2.5),
    s('extract text from image', 3), s('parse resume', 3), s('resume parsing', 3),
    s('parse invoice', 3), s('image recognition', 3), s('detect objects', 2.5),
    s('id verification', 2),
  ],
  video_calling: [
    s('video call', 3), s('video interview', 3), s('video chat', 3),
    s('live call', 2.5), s('conferencing', 3), s('webinar', 2.5),
    s('face to face', 2), s('one on one session', 2.5), s('virtual meeting', 3),
    s('screen share', 2.5),
  ],
  video_streaming: [
    s('stream video', 3), s('video streaming', 3), s('watch video', 2),
    s('recorded video', 2), s('live stream', 3), s('vod', 2.5), s('playback', 2),
  ],
  realtime: [
    s('real time', 2), s('realtime', 2), s('live update', 3), s('websocket', 3),
    s('collaborate', 2), s('presence', 2), s('live cursor', 3), s('multiplayer', 2.5),
  ],
  search: [
    s('search', 2.5), s('filter', 1.5), s('discover', 1.5), s('browse', 1.5),
    s('find', 1), s('autocomplete', 2.5), s('full text', 3),
  ],
  analytics: [
    s('analytics', 3), s('metrics', 2), s('dashboard', 1.5), s('track usage', 3),
    s('insights', 1.5), s('report', 1.5), s('funnel', 2.5), s('retention', 2),
    s('conversion', 2),
  ],
  error_monitoring: [
    s('error tracking', 3), s('monitoring', 2), s('crash', 2.5), s('uptime', 2.5),
    s('observability', 3), s('debug', 1.5),
  ],
  logging: [s('logs', 2.5), s('logging', 3), s('audit trail', 2.5)],
  maps_location: [
    s('map', 2.5), s('maps', 3), s('location', 2), s('nearby', 2.5),
    s('directions', 2.5), s('route', 2), s('delivery tracking', 2.5),
    s('gps', 2.5), s('distance', 2),
  ],
  geocoding: [s('address', 2), s('geocode', 3), s('pincode', 2), s('postcode', 2), s('coordinates', 2.5)],
  background_jobs: [
    s('background job', 3), s('queue', 2.5), s('worker', 2), s('async', 2),
    s('batch', 2), s('cron', 3), s('scheduled task', 3), s('pipeline', 1.5),
  ],
  caching: [s('cache', 3), s('caching', 3), s('rate limit', 2.5), s('redis', 3)],
  scheduling: [
    s('schedule', 2.5), s('booking', 3), s('appointment', 3), s('calendar', 3),
    s('availability', 2.5), s('slot', 2), s('reschedule', 2.5), s('meeting', 1.5),
  ],
  pdf_generation: [
    s('pdf', 3), s('generate report', 2), s('certificate', 2.5),
    s('e-signature', 3), s('sign document', 3), s('contract', 2),
  ],
  translation: [
    s('translate', 3), s('translation', 3), s('multilingual', 3),
    s('localise', 2.5), s('localize', 2.5), s('regional language', 3),
  ],
  moderation: [
    s('moderation', 3), s('moderate', 2.5), s('abuse', 2), s('spam', 2),
    s('inappropriate content', 3), s('safety', 1.5), s('flag content', 2.5),
  ],
  web_scraping: [
    s('scrape', 3), s('crawl', 2.5), s('public discussions', 2.5),
    s('reddit', 2), s('forum', 2), s('web data', 2.5), s('competitor data', 2),
  ],
  hosting: [s('deploy', 2), s('hosting', 3), s('production', 1.5), s('go live', 2), s('launch', 1)],
  cdn: [s('cdn', 3), s('fast delivery', 1.5), s('global users', 2)],
  feature_flags: [s('feature flag', 3), s('rollout', 2), s('beta users', 2), s('toggle', 2)],
  ab_testing: [s('a/b test', 3), s('ab test', 3), s('experiment', 2.5), s('split test', 3)],
  crm: [s('crm', 3), s('lead', 2), s('sales pipeline', 3), s('contacts', 1.5)],
  support_chat: [
    s('chat', 2), s('messaging', 2.5), s('direct message', 3), s('support chat', 3),
    s('live chat', 3), s('conversation', 1.5), s('dm', 2),
  ],
  kyc_identity: [
    s('kyc', 3), s('identity verification', 3), s('verify identity', 3),
    s('aadhaar', 3), s('background check', 2.5), s('document verification', 3),
  ],
  weather: [s('weather', 3), s('forecast', 2.5), s('temperature', 2), s('rainfall', 2.5)],
  currency_fx: [s('currency', 2.5), s('exchange rate', 3), s('forex', 3), s('multi currency', 3)],
};

/**
 * Capabilities that come along for the ride.
 *
 * `from` fires `to` at `factor` of its own confidence. Chains resolve one hop
 * at a time so an implied capability can itself imply another, but a lower
 * factor each hop stops the whole taxonomy lighting up.
 */
export interface Implication {
  from: CapabilityId;
  to: CapabilityId;
  factor: number;
  reason: string;
}

export const IMPLICATIONS: Implication[] = [
  { from: 'payments', to: 'auth', factor: 0.9, reason: 'You cannot charge a customer you cannot identify.' },
  { from: 'payments', to: 'database', factor: 0.85, reason: 'Orders and entitlements have to be stored somewhere.' },
  { from: 'payments', to: 'email', factor: 0.8, reason: 'Receipts and failed-payment notices are expected after a charge.' },
  { from: 'subscriptions', to: 'payments', factor: 0.95, reason: 'A subscription is a recurring charge, so it needs a processor.' },
  { from: 'subscriptions', to: 'email', factor: 0.75, reason: 'Renewal and dunning emails are part of any subscription.' },

  { from: 'file_upload', to: 'storage', factor: 0.95, reason: 'Uploaded files have to live somewhere durable.' },
  { from: 'file_upload', to: 'auth', factor: 0.7, reason: 'Uploads belong to a user, otherwise anyone can write to your bucket.' },
  { from: 'storage', to: 'cdn', factor: 0.45, reason: 'Stored media is usually served back to users, and origin bandwidth is expensive.' },

  { from: 'video_calling', to: 'auth', factor: 0.85, reason: 'Rooms need identity so the right people join the right call.' },
  { from: 'video_calling', to: 'scheduling', factor: 0.6, reason: 'Calls between two parties usually have to be booked first.' },
  { from: 'video_calling', to: 'storage', factor: 0.55, reason: 'Recordings are the usual follow-on requirement.' },
  { from: 'video_calling', to: 'speech_to_text', factor: 0.4, reason: 'Recorded calls are commonly transcribed for review.' },

  { from: 'speech_to_text', to: 'storage', factor: 0.6, reason: 'Audio has to be stored before or during transcription.' },
  { from: 'speech_to_text', to: 'background_jobs', factor: 0.55, reason: 'Transcription runs longer than a request timeout allows.' },

  { from: 'llm', to: 'background_jobs', factor: 0.5, reason: 'Model calls are slow enough to belong off the request path.' },
  { from: 'llm', to: 'caching', factor: 0.45, reason: 'Repeat prompts are expensive to re-run; caching cuts the bill directly.' },
  { from: 'llm', to: 'moderation', factor: 0.35, reason: 'User-supplied prompts reaching a model need a safety layer.' },

  { from: 'vector_search', to: 'embeddings', factor: 0.9, reason: 'Vector search needs something to produce the vectors.' },
  { from: 'embeddings', to: 'vector_search', factor: 0.7, reason: 'Embeddings are only useful once you can query them.' },

  { from: 'vision_ocr', to: 'file_upload', factor: 0.8, reason: 'Documents have to be uploaded before they can be read.' },
  { from: 'vision_ocr', to: 'background_jobs', factor: 0.5, reason: 'Document parsing is slow enough to queue.' },

  { from: 'scheduling', to: 'email', factor: 0.7, reason: 'Bookings generate confirmations and reminders.' },
  { from: 'scheduling', to: 'auth', factor: 0.7, reason: 'A booking belongs to a specific person.' },

  { from: 'in_app_notifications', to: 'realtime', factor: 0.55, reason: 'Notifications that arrive on refresh do not feel like notifications.' },
  { from: 'support_chat', to: 'realtime', factor: 0.8, reason: 'Chat that is not live is email.' },
  { from: 'support_chat', to: 'auth', factor: 0.75, reason: 'Messages need a sender identity.' },
  { from: 'support_chat', to: 'moderation', factor: 0.4, reason: 'User-to-user messaging attracts abuse.' },

  { from: 'search', to: 'database', factor: 0.6, reason: 'Something has to hold the records being searched.' },
  { from: 'maps_location', to: 'geocoding', factor: 0.7, reason: 'Addresses must become coordinates before they can be placed on a map.' },
  { from: 'sms', to: 'auth', factor: 0.6, reason: 'SMS in a product is usually phone verification.' },
  { from: 'auth', to: 'database', factor: 0.7, reason: 'User records have to be stored.' },
  { from: 'auth', to: 'email', factor: 0.65, reason: 'Verification and password reset are email flows.' },
];

/**
 * The unglamorous capabilities every shipped product needs, which no founder
 * lists in a pitch. Included at low confidence and marked 'supporting' or
 * 'optional' so they inform the stack without crowding out the real answer.
 */
export const BASELINE: { capability: CapabilityId; confidence: number; reason: string }[] = [
  { capability: 'database', confidence: 0.55, reason: 'Every product with users needs somewhere to keep their data.' },
  { capability: 'auth', confidence: 0.5, reason: 'Assumed as soon as the product has accounts of any kind.' },
  { capability: 'hosting', confidence: 0.5, reason: 'The application has to run somewhere users can reach it.' },
  { capability: 'error_monitoring', confidence: 0.42, reason: 'Without it you find out about production bugs from users.' },
  { capability: 'analytics', confidence: 0.38, reason: 'You cannot validate an idea you are not measuring.' },
  { capability: 'email', confidence: 0.36, reason: 'Sign-up, reset and receipt emails appear in almost every product.' },
];

/** Words that mean "India" for regional ranking purposes. */
export const REGION_HINTS: Record<string, string[]> = {
  IN: ['india', 'indian', 'bharat', 'upi', 'rupee', 'inr', 'aadhaar', 'bengaluru',
       'bangalore', 'mumbai', 'delhi', 'hyderabad', 'chennai', 'pune', 'gst'],
  US: ['united states', 'usa', 'america', 'american', 'us-based', 'dollar'],
  GB: ['uk', 'united kingdom', 'britain', 'british', 'london'],
  EU: ['europe', 'european', 'eu', 'gdpr', 'germany', 'france', 'netherlands'],
  SG: ['singapore'],
  AE: ['uae', 'dubai', 'emirates'],
};

/** Rough signals that the product is consumer-facing rather than B2B. */
export const AUDIENCE_HINTS = {
  b2b: ['business', 'company', 'companies', 'team', 'teams', 'enterprise', 'recruiter',
        'employer', 'organisation', 'organization', 'saas', 'b2b', 'client', 'agency',
        'startup', 'founder', 'admin'],
  b2c: ['consumer', 'people', 'users', 'students', 'patients', 'customers', 'shoppers',
        'individuals', 'everyone', 'anyone', 'b2c', 'personal'],
  mobile: ['mobile app', 'ios', 'android', 'smartphone', 'app store', 'play store', 'phone app'],
};
