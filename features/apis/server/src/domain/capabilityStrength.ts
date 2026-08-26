/**
 * How central each capability is to a given product.
 *
 * A capability link on its own is binary and that loses information. OpenAI
 * genuinely does speech-to-text, but transcription is not what OpenAI is
 * *for*, and a request that only needs transcription should see Deepgram
 * first. Without this, breadth beats focus: whichever API claims the most
 * capabilities wins every category it touches.
 *
 * Anything not listed defaults to 1.0, so only the multi-capability providers
 * need an entry.
 */
import type { CapabilityId } from '@vwp/shared';

import { DIRECTORY_CAPABILITY_STRENGTH } from './directoryCatalogue.js';

export const CAPABILITY_STRENGTH: Record<string, Partial<Record<CapabilityId, number>>> = {
  openai: {
    llm: 1.0,
    embeddings: 0.9,
    image_generation: 0.8,
    vision_ocr: 0.7,
    speech_to_text: 0.7,
    text_to_speech: 0.65,
    moderation: 0.6,
  },
  'google-gemini': {
    llm: 1.0,
    embeddings: 0.85,
    vision_ocr: 0.75,
    image_generation: 0.7,
  },
  anthropic: { llm: 1.0, vision_ocr: 0.6 },
  groq: { llm: 1.0, speech_to_text: 0.7 },
  mistral: { llm: 1.0, embeddings: 0.8 },
  replicate: {
    image_generation: 0.9,
    llm: 0.6,
    speech_to_text: 0.6,
    vision_ocr: 0.55,
  },
  assemblyai: { speech_to_text: 1.0, moderation: 0.6 },

  supabase: { database: 1.0, auth: 0.85, storage: 0.8, realtime: 0.75 },
  'supabase-storage': { storage: 1.0, file_upload: 0.9 },
  'supabase-auth': { auth: 1.0 },
  'mongodb-atlas': { database: 1.0, search: 0.7, vector_search: 0.65 },
  'firebase-firestore': { database: 1.0, realtime: 0.85 },

  cloudinary: { storage: 0.9, file_upload: 0.9, cdn: 0.7 },
  'cloudflare-r2': { storage: 1.0, cdn: 0.6 },
  uploadthing: { file_upload: 1.0, storage: 0.75 },
  mux: { video_streaming: 1.0, storage: 0.5 },

  twilio: { sms: 1.0, video_calling: 0.55 },
  novu: { in_app_notifications: 1.0, push_notifications: 0.8, email: 0.6 },
  'stream-chat': { support_chat: 1.0, realtime: 0.7, in_app_notifications: 0.6 },

  livekit: { video_calling: 1.0, realtime: 0.7 },
  agora: { video_calling: 1.0, realtime: 0.6 },

  posthog: { analytics: 1.0, feature_flags: 0.85, ab_testing: 0.8 },
  sentry: { error_monitoring: 1.0, logging: 0.6 },
  betterstack: { logging: 1.0, error_monitoring: 0.6 },
  kinde: { auth: 1.0, feature_flags: 0.5 },

  vercel: { hosting: 1.0, cdn: 0.8 },
  netlify: { hosting: 1.0, cdn: 0.75 },
  'cloudflare-pages': { hosting: 0.9, cdn: 1.0, caching: 0.7 },
  render: { hosting: 1.0, background_jobs: 0.6, database: 0.5 },
  railway: { hosting: 1.0, database: 0.6 },

  'upstash-redis': { caching: 1.0, background_jobs: 0.6 },
  inngest: { background_jobs: 1.0, scheduling: 0.7 },
  'trigger-dev': { background_jobs: 1.0, scheduling: 0.7 },

  meilisearch: { search: 1.0, vector_search: 0.6 },
  'google-maps': { maps_location: 1.0, geocoding: 0.9 },
  mapbox: { maps_location: 1.0, geocoding: 0.8 },
  stripe: { payments: 1.0, subscriptions: 0.95 },
  razorpay: { payments: 1.0, subscriptions: 0.8 },
  paddle: { payments: 0.9, subscriptions: 1.0 },
  'lemon-squeezy': { payments: 0.85, subscriptions: 0.95 },
  paypal: { payments: 0.85 },
  documenso: { pdf_generation: 1.0 },

  // Imported rows carry generated strengths: their category capability at 1.0
  // and each inferred extra well below it. Spread last but keyed by slug, and
  // the importer never emits a curated slug, so nothing above is overwritten.
  ...DIRECTORY_CAPABILITY_STRENGTH,
};
