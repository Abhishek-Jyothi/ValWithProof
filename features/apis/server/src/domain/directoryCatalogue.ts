/**
 * GENERATED FILE — do not edit by hand.
 *
 * Produced by `npm run import:directory` from data/api_directory_dataset.csv.
 * Every row here is inferred rather than curated: capabilities come from
 * keyword rules, the five sub-scores are functions of the directory's single
 * popularity number, and key pages are derived from the provider's own domain
 * and re-checked against the server's registrable-domain rule.
 *
 * That is why each row carries source: 'directory'. The ranker uses it to
 * prefer a hand-reviewed entry in a close call, and the UI uses it to say
 * where the key link came from. Edit the importer, not this file.
 *
 * 704 rows across 9 categories.
 */
import type { CapabilityId } from '@vwp/shared';

import type { SeedApi } from './catalogue.js';

export const DIRECTORY_APIS: SeedApi[] = [
  {
    "slug": "46elks",
    "name": "46elks",
    "category": "messaging",
    "website": "https://46elks.com",
    "docs": "https://46elks.com/docs",
    "keyUrl": "https://46elks.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 20,
    "docsScore": 26,
    "community": 19,
    "reliability": 29,
    "scalability": 30,
    "description": "Nordic SMS and voice API for developers",
    "bestFor": "Teams already on 46elks or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ably",
    "name": "Ably",
    "category": "messaging",
    "website": "https://ably.com",
    "docs": "https://ably.com/docs",
    "keyUrl": "https://ably.com",
    "pricing": "Freemium",
    "freeTier": "6M messages/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 6M messages/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Realtime pub/sub, presence, and message queues",
    "bestFor": "Teams already on Ably or shopping the email & messaging category; there is a free tier (6M messages/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "realtime",
      "background_jobs",
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "abstract-email-validation",
    "name": "Abstract Email Validation",
    "category": "messaging",
    "website": "https://abstractapi.com",
    "docs": "https://abstractapi.com/api/email-verification-validation-api",
    "keyUrl": "https://abstractapi.com",
    "pricing": "Freemium",
    "freeTier": "100 req/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 req/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Email format, deliverability, and disposable checks",
    "bestFor": "Teams already on Abstract API or shopping the email & messaging category; there is a free tier (100 req/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "activecampaign",
    "name": "ActiveCampaign",
    "category": "messaging",
    "website": "https://activecampaign.com",
    "docs": "https://developers.activecampaign.com/",
    "keyUrl": "https://activecampaign.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Marketing automation, CRM, and email API",
    "bestFor": "Teams already on ActiveCampaign or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email",
      "crm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "activeloop-deep-lake",
    "name": "Activeloop Deep Lake",
    "category": "search",
    "website": "https://activeloop.ai",
    "docs": "https://docs.activeloop.ai/",
    "keyUrl": "https://activeloop.ai",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Multimodal AI database for unstructured data",
    "bestFor": "Teams already on Activeloop or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "database",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "adobe-pdf-services",
    "name": "Adobe PDF Services",
    "category": "storage",
    "website": "https://adobe.com",
    "docs": "https://developers.adobe.com/",
    "keyUrl": "https://adobe.com",
    "pricing": "Freemium",
    "freeTier": "500 transactions/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 500 transactions/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "PDF creation, OCR, extraction, and conversion APIs",
    "bestFor": "Teams already on Adobe or shopping the storage & media category; there is a free tier (500 transactions/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "adyen",
    "name": "Adyen",
    "category": "payments",
    "website": "https://adyen.com",
    "docs": "https://adyen.com/docs",
    "keyUrl": "https://adyen.com",
    "pricing": "Usage Based",
    "freeTier": "Test env free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test env free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 85,
    "docsScore": 85,
    "community": 81,
    "reliability": 84,
    "scalability": 82,
    "description": "Unified global payments, POS, and risk management",
    "bestFor": "Teams already on Adyen or shopping the payments & billing category; there is a free tier (Test env free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby",
      "Go"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aerospike",
    "name": "Aerospike",
    "category": "backend",
    "website": "https://aerospike.com",
    "docs": "https://docs.aerospike.com/",
    "keyUrl": "https://aerospike.com",
    "pricing": "Freemium",
    "freeTier": "Community edition free",
    "pricingNotes": "Freemium pricing; quoted limit: Community edition free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Real-time NoSQL database for high-throughput workloads",
    "bestFor": "Teams already on Aerospike or shopping the database & backend category; there is a free tier (Community edition free) to try it on.",
    "sdk": [
      "Java",
      "Python",
      "Go",
      "JavaScript",
      ".NET",
      "Rust"
    ],
    "install": null,
    "caps": [
      "database",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "affirm",
    "name": "Affirm",
    "category": "payments",
    "website": "https://affirm.com",
    "docs": "https://developers.affirm.com/",
    "keyUrl": "https://affirm.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Pay-over-time financing and checkout API",
    "bestFor": "Teams already on Affirm or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "afterpay",
    "name": "Afterpay",
    "category": "payments",
    "website": "https://afterpay.com",
    "docs": "https://developers.afterpay.com/",
    "keyUrl": "https://afterpay.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Buy now pay later installments for merchants",
    "bestFor": "Teams already on Block or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ai21-labs",
    "name": "AI21 Labs",
    "category": "ai",
    "website": "https://ai21.com",
    "docs": "https://docs.ai21.com/",
    "keyUrl": "https://ai21.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Jamba models and task-specific language APIs",
    "bestFor": "Teams already on AI21 or shopping the ai & machine learning category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "airbyte",
    "name": "Airbyte",
    "category": "observability",
    "website": "https://airbyte.com",
    "docs": "https://airbyte.com/docs",
    "keyUrl": "https://airbyte.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Open-source ELT connectors with cloud API",
    "bestFor": "Teams already on Airbyte or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aircall",
    "name": "Aircall",
    "category": "media",
    "website": "https://aircall.io",
    "docs": "https://developers.aircall.io/",
    "keyUrl": "https://aircall.io",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Cloud call center with public API and webhooks",
    "bestFor": "Teams already on Aircall or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "airship",
    "name": "Airship",
    "category": "messaging",
    "website": "https://airship.com",
    "docs": "https://docs.airship.com/",
    "keyUrl": "https://airship.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Mobile engagement, push, and in-app experiences",
    "bestFor": "Teams already on Airship or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "Java"
    ],
    "install": null,
    "caps": [
      "push_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "airwallex",
    "name": "Airwallex",
    "category": "payments",
    "website": "https://airwallex.com",
    "docs": "https://developers.airwallex.com/",
    "keyUrl": "https://airwallex.com",
    "pricing": "Usage Based",
    "freeTier": "Demo env free",
    "pricingNotes": "Usage-based pricing; quoted limit: Demo env free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Global payments, FX, cards, and business accounts",
    "bestFor": "Teams already on Airwallex or shopping the payments & billing category; there is a free tier (Demo env free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments",
      "currency_fx"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aiven",
    "name": "Aiven",
    "category": "backend",
    "website": "https://aiven.io",
    "docs": "https://docs.aiven.io/",
    "keyUrl": "https://aiven.io",
    "pricing": "Freemium",
    "freeTier": "Free plans available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plans available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Managed open-source data infrastructure platform",
    "bestFor": "Teams already on Aiven or shopping the database & backend category; there is a free tier (Free plans available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "algolia-recommend",
    "name": "Algolia Recommend",
    "category": "search",
    "website": "https://algolia.com",
    "docs": "https://algolia.com/doc/guides/algolia-recommend/",
    "keyUrl": "https://dashboard.algolia.com/account/api-keys",
    "pricing": "Subscription",
    "freeTier": "Free tier available",
    "pricingNotes": "Paid pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "AI product recommendation models on search data",
    "bestFor": "Teams already on Algolia or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "alibaba-dashscope",
    "name": "Alibaba DashScope",
    "category": "ai",
    "website": "https://alibabacloud.com",
    "docs": "https://www.alibabacloud.com/help/en/model-studio/",
    "keyUrl": "https://alibabacloud.com",
    "pricing": "Usage Based",
    "freeTier": "Free quota",
    "pricingNotes": "Usage-based pricing; quoted limit: Free quota. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Qwen model family for text, vision, and audio",
    "bestFor": "Teams already on Alibaba Cloud or shopping the ai & machine learning category; there is a free tier (Free quota) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-aurora",
    "name": "Amazon Aurora",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/aurora/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Serverless free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: Serverless free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 78,
    "docsScore": 78,
    "community": 74,
    "reliability": 78,
    "scalability": 76,
    "description": "MySQL and Postgres-compatible cloud-native database",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (Serverless free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-bedrock",
    "name": "Amazon Bedrock",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/bedrock/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 88,
    "docsScore": 87,
    "community": 84,
    "reliability": 87,
    "scalability": 84,
    "description": "Managed access to foundation models from many providers",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-chime-sdk",
    "name": "Amazon Chime SDK",
    "category": "media",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/chime-sdk/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free tier limited",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier limited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Embed real-time voice, video, and messaging into apps",
    "bestFor": "Teams already on AWS or shopping the voice & video category; there is a free tier (Free tier limited) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "realtime",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-cognito",
    "name": "Amazon Cognito",
    "category": "auth",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/cognito/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Freemium",
    "freeTier": "50k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 50k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "User pools and identity pools for app authentication",
    "bestFor": "Teams already on AWS or shopping the authentication category; there is a free tier (50k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-comprehend",
    "name": "Amazon Comprehend",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/comprehend/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "50k units/mo free 12mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 50k units/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "NLP for sentiment, entities, PII, and topic modeling",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category; there is a free tier (50k units/mo free 12mo) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-connect",
    "name": "Amazon Connect",
    "category": "media",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/connect/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free tier limited",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier limited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Cloud contact center with programmable contact flows",
    "bestFor": "Teams already on AWS or shopping the voice & video category; there is a free tier (Free tier limited) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-dynamodb",
    "name": "Amazon DynamoDB",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/dynamodb/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "25GB free tier",
    "pricingNotes": "Usage-based pricing; quoted limit: 25GB free tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 86,
    "docsScore": 85,
    "community": 82,
    "reliability": 85,
    "scalability": 83,
    "description": "Serverless key-value and document NoSQL database",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (25GB free tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "hosting",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-elasticache",
    "name": "Amazon ElastiCache",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/elasticache/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "750 hrs/mo free 12mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 750 hrs/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Managed Redis and Memcached in-memory caching",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (750 hrs/mo free 12mo) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "caching"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-eventbridge",
    "name": "Amazon EventBridge",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/eventbridge/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free custom events tier",
    "pricingNotes": "Usage-based pricing; quoted limit: Free custom events tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Serverless event bus with schema registry and rules",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (Free custom events tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-ivs",
    "name": "Amazon IVS",
    "category": "media",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/ivs/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial hours",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial hours. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Low-latency managed interactive live video streaming",
    "bestFor": "Teams already on AWS or shopping the voice & video category; there is a free tier (Free trial hours) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-kendra",
    "name": "Amazon Kendra",
    "category": "search",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/kendra/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Subscription",
    "freeTier": "Developer edition trial",
    "pricingNotes": "Paid pricing; quoted limit: Developer edition trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "ML-powered enterprise search across content repositories",
    "bestFor": "Teams already on AWS or shopping the search & vector category; there is a free tier (Developer edition trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-neptune",
    "name": "Amazon Neptune",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/neptune/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Managed graph database supporting Gremlin and SPARQL",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-opensearch-service",
    "name": "Amazon OpenSearch Service",
    "category": "search",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/opensearch-service/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "750 hrs/mo free 12mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 750 hrs/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Managed OpenSearch and Elasticsearch clusters",
    "bestFor": "Teams already on AWS or shopping the search & vector category; there is a free tier (750 hrs/mo free 12mo) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-polly",
    "name": "Amazon Polly",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/polly/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "5M chars/mo free 12mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 5M chars/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Neural text-to-speech in dozens of languages",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category; there is a free tier (5M chars/mo free 12mo) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-rds",
    "name": "Amazon RDS",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/rds/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "750 hrs/mo free 12mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 750 hrs/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 84,
    "docsScore": 84,
    "community": 80,
    "reliability": 83,
    "scalability": 81,
    "description": "Managed relational database service for six engines",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (750 hrs/mo free 12mo) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-redshift",
    "name": "Amazon Redshift",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/redshift/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Petabyte-scale cloud data warehouse with Data API",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-rekognition",
    "name": "Amazon Rekognition",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/rekognition/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Freemium",
    "freeTier": "5k images/mo free 12mo",
    "pricingNotes": "Freemium pricing; quoted limit: 5k images/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "Image and video analysis, moderation, and face search",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category; there is a free tier (5k images/mo free 12mo) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "moderation",
      "search",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-s3",
    "name": "Amazon S3",
    "category": "storage",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/s3/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "5GB free 12 months",
    "pricingNotes": "Usage-based pricing; quoted limit: 5GB free 12 months. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 100,
    "docsScore": 98,
    "community": 95,
    "reliability": 97,
    "scalability": 94,
    "description": "Object storage with versioning, lifecycle, and events",
    "bestFor": "Teams already on AWS or shopping the storage & media category; there is a free tier (5GB free 12 months) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-sagemaker",
    "name": "Amazon SageMaker",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/sagemaker/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "Free tier 2 months",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier 2 months. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Build, train, and deploy machine learning models",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category; there is a free tier (Free tier 2 months) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-ses",
    "name": "Amazon SES",
    "category": "messaging",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/ses/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "3k msgs/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 3k msgs/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 86,
    "docsScore": 85,
    "community": 82,
    "reliability": 85,
    "scalability": 83,
    "description": "High-volume, low-cost transactional email sending",
    "bestFor": "Teams already on AWS or shopping the email & messaging category; there is a free tier (3k msgs/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-sns",
    "name": "Amazon SNS",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/sns/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "1M publishes/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1M publishes/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Pub/sub notification fanout to queues, email, and SMS",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (1M publishes/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms",
      "email",
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-sqs",
    "name": "Amazon SQS",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/sqs/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "1M requests/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1M requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Fully managed message queuing for decoupled services",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (1M requests/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amazon-transcribe",
    "name": "Amazon Transcribe",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/transcribe/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "60 min/mo free 12mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 60 min/mo free 12mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Automatic speech recognition with custom vocabulary",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category; there is a free tier (60 min/mo free 12mo) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "speech_to_text"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amberflo",
    "name": "Amberflo",
    "category": "payments",
    "website": "https://amberflo.io",
    "docs": "https://docs.amberflo.io/",
    "keyUrl": "https://amberflo.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Metering, usage billing, and pricing experimentation",
    "bestFor": "Teams already on Amberflo or shopping the payments & billing category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "ab_testing",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "amplitude",
    "name": "Amplitude",
    "category": "observability",
    "website": "https://amplitude.com",
    "docs": "https://docs.amplitude.com/",
    "keyUrl": "https://analytics.amplitude.com",
    "pricing": "Freemium",
    "freeTier": "50k MTU free",
    "pricingNotes": "Freemium pricing; quoted limit: 50k MTU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Digital analytics with behavioral cohorts and export API",
    "bestFor": "Teams already on Amplitude or shopping the analytics & monitoring category; there is a free tier (50k MTU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "anrok",
    "name": "Anrok",
    "category": "payments",
    "website": "https://anrok.com",
    "docs": "https://docs.anrok.com/",
    "keyUrl": "https://anrok.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 29,
    "docsScore": 34,
    "community": 28,
    "reliability": 37,
    "scalability": 37,
    "description": "Sales tax compliance built for SaaS companies",
    "bestFor": "Teams already on Anrok or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ant-media-server",
    "name": "Ant Media Server",
    "category": "media",
    "website": "https://antmedia.io",
    "docs": "https://docs.antmedia.io/",
    "keyUrl": "https://antmedia.io",
    "pricing": "Subscription",
    "freeTier": "Community edition free",
    "pricingNotes": "Paid pricing; quoted limit: Community edition free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Ultra-low-latency streaming server with REST API",
    "bestFor": "Teams already on Ant Media or shopping the voice & video category; there is a free tier (Community edition free) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "anthropic-api",
    "name": "Anthropic API",
    "category": "ai",
    "website": "https://anthropic.com",
    "docs": "https://anthropic.com/en/api",
    "keyUrl": "https://console.anthropic.com/settings/keys",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 98,
    "docsScore": 96,
    "community": 93,
    "reliability": 95,
    "scalability": 92,
    "description": "Claude models for text, vision, tool use, and agents",
    "bestFor": "Teams already on Anthropic or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "Ruby",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "anvil",
    "name": "Anvil",
    "category": "storage",
    "website": "https://useanvil.com",
    "docs": "https://docs.useanvil.com/",
    "keyUrl": "https://useanvil.com",
    "pricing": "Freemium",
    "freeTier": "Free dev tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "PDF filling, generation, and e-sign workflow API",
    "bestFor": "Teams already on Anvil or shopping the storage & media category; there is a free tier (Free dev tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "apache-superset",
    "name": "Apache Superset",
    "category": "observability",
    "website": "https://superset.apache.org",
    "docs": "https://superset.apache.org/docs/api",
    "keyUrl": "https://superset.apache.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Open-source data exploration and visualization API",
    "bestFor": "Teams already on ASF or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "api-video",
    "name": "api.video",
    "category": "storage",
    "website": "https://api.video",
    "docs": "https://api.video/docs",
    "keyUrl": "https://api.video",
    "pricing": "Freemium",
    "freeTier": "Free sandbox",
    "pricingNotes": "Freemium pricing; quoted limit: Free sandbox. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Video upload, transcoding, live streaming, and player",
    "bestFor": "Teams already on api.video or shopping the storage & media category; there is a free tier (Free sandbox) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Go",
      ".NET",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "file_upload",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "api-video-live",
    "name": "api.video Live",
    "category": "media",
    "website": "https://api.video",
    "docs": "https://api.video/docs/api/live-streams",
    "keyUrl": "https://api.video",
    "pricing": "Freemium",
    "freeTier": "Free sandbox",
    "pricingNotes": "Freemium pricing; quoted limit: Free sandbox. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Live streaming creation and RTMP ingest API",
    "bestFor": "Teams already on api.video or shopping the voice & video category; there is a free tier (Free sandbox) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Go",
      ".NET",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "api2pdf",
    "name": "Api2Pdf",
    "category": "storage",
    "website": "https://api2pdf.com",
    "docs": "https://docs.api2pdf.com/",
    "keyUrl": "https://api2pdf.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "Serverless PDF generation from HTML, URLs, and Office files",
    "bestFor": "Teams already on Api2Pdf or shopping the storage & media category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Ruby",
      "Java"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "hosting",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "apify",
    "name": "Apify",
    "category": "search",
    "website": "https://apify.com",
    "docs": "https://docs.apify.com/",
    "keyUrl": "https://apify.com",
    "pricing": "Freemium",
    "freeTier": "$5/mo free credit",
    "pricingNotes": "Freemium pricing; quoted limit: $5/mo free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Web scraping and automation actor marketplace API",
    "bestFor": "Teams already on Apify or shopping the search & vector category; there is a free tier ($5/mo free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "web_scraping",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "apple-music-api",
    "name": "Apple Music API",
    "category": "storage",
    "website": "https://apple.com",
    "docs": "https://developer.apple.com/documentation/applemusicapi",
    "keyUrl": "https://apple.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Requires dev account. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Music catalog, library, and playlist management",
    "bestFor": "Teams already on Apple or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Swift",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "appwrite",
    "name": "Appwrite",
    "category": "backend",
    "website": "https://appwrite.io",
    "docs": "https://appwrite.io/docs",
    "keyUrl": "https://appwrite.io",
    "pricing": "Freemium",
    "freeTier": "Free cloud tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free cloud tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Open-source backend with database, auth, storage, functions",
    "bestFor": "Teams already on Appwrite or shopping the database & backend category; there is a free tier (Free cloud tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      ".NET",
      "Swift",
      "Kotlin",
      "Dart"
    ],
    "install": null,
    "caps": [
      "database",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "appwrite-account",
    "name": "Appwrite Account",
    "category": "auth",
    "website": "https://appwrite.io",
    "docs": "https://appwrite.io/docs",
    "keyUrl": "https://appwrite.io",
    "pricing": "Freemium",
    "freeTier": "Free cloud tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free cloud tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 63,
    "docsScore": 65,
    "community": 60,
    "reliability": 66,
    "scalability": 64,
    "description": "Open-source BaaS account and session APIs",
    "bestFor": "Teams already on Appwrite or shopping the authentication category; there is a free tier (Free cloud tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      ".NET",
      "Swift",
      "Kotlin",
      "Dart"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "arangodb-oasis",
    "name": "ArangoDB Oasis",
    "category": "backend",
    "website": "https://arangodb.com",
    "docs": "https://docs.arangodb.com/",
    "keyUrl": "https://arangodb.com",
    "pricing": "Freemium",
    "freeTier": "14-day free trial",
    "pricingNotes": "Freemium pricing; quoted limit: 14-day free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Multi-model graph, document, and key-value database",
    "bestFor": "Teams already on ArangoDB or shopping the database & backend category; there is a free tier (14-day free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "PHP",
      "Rust"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "arize-phoenix",
    "name": "Arize Phoenix",
    "category": "ai",
    "website": "https://arize.com",
    "docs": "https://arize.com/docs/phoenix",
    "keyUrl": "https://arize.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Open-source LLM tracing and evaluation platform",
    "bestFor": "Teams already on Arize AI or shopping the ai & machine learning category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "arkose-labs",
    "name": "Arkose Labs",
    "category": "auth",
    "website": "https://arkoselabs.com",
    "docs": "https://docs.arkoselabs.com/",
    "keyUrl": "https://arkoselabs.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 49,
    "docsScore": 52,
    "community": 47,
    "reliability": 54,
    "scalability": 53,
    "description": "Bot detection and adaptive challenge platform",
    "bestFor": "Teams already on Arkose Labs or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aserto",
    "name": "Aserto",
    "category": "auth",
    "website": "https://aserto.com",
    "docs": "https://docs.aserto.com/",
    "keyUrl": "https://aserto.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 41,
    "docsScore": 45,
    "community": 39,
    "reliability": 47,
    "scalability": 47,
    "description": "Fine-grained authorization built on OpenFGA and Topaz",
    "bestFor": "Teams already on Aserto or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aspose-cloud",
    "name": "Aspose Cloud",
    "category": "storage",
    "website": "https://aspose.cloud",
    "docs": "https://docs.aspose.cloud/",
    "keyUrl": "https://aspose.cloud",
    "pricing": "Freemium",
    "freeTier": "150 calls/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 150 calls/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Document manipulation APIs for Word, Excel, PDF, and more",
    "bestFor": "Teams already on Aspose or shopping the storage & media category; there is a free tier (150 calls/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "au10tix",
    "name": "AU10TIX",
    "category": "auth",
    "website": "https://au10tix.com",
    "docs": "https://developers.au10tix.com/",
    "keyUrl": "https://au10tix.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Automated ID document authentication at scale",
    "bestFor": "Teams already on AU10TIX or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "auth-js",
    "name": "Auth.js",
    "category": "auth",
    "website": "https://authjs.dev",
    "docs": "https://authjs.dev/getting-started",
    "keyUrl": "https://authjs.dev",
    "pricing": "Open Source",
    "freeTier": "Library, no limit",
    "pricingNotes": "Open Source pricing; quoted limit: Library, no limit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 79,
    "docsScore": 79,
    "community": 75,
    "reliability": 79,
    "scalability": 77,
    "description": "Open-source authentication for Next.js and web frameworks",
    "bestFor": "Teams already on Auth.js or shopping the authentication category; there is a free tier (Library, no limit) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "sdklibrary",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "authentik",
    "name": "Authentik",
    "category": "auth",
    "website": "https://goauthentik.io",
    "docs": "https://goauthentik.io/docs",
    "keyUrl": "https://goauthentik.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Self-hosted IdP supporting SAML, OIDC, and LDAP",
    "bestFor": "Teams already on Authentik Security or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "authgear",
    "name": "Authgear",
    "category": "auth",
    "website": "https://authgear.com",
    "docs": "https://authgear.com/docs",
    "keyUrl": "https://authgear.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Open-source auth with passkeys, OTP, and biometrics",
    "bestFor": "Teams already on Oursky or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Go",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "authorize-net",
    "name": "Authorize.Net",
    "category": "payments",
    "website": "https://authorize.net",
    "docs": "https://developers.authorize.net/",
    "keyUrl": "https://authorize.net",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Payment gateway for cards, eChecks, and recurring billing",
    "bestFor": "Teams already on Visa or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments",
      "subscriptions"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "authsignal",
    "name": "Authsignal",
    "category": "auth",
    "website": "https://authsignal.com",
    "docs": "https://authsignal.com/docs",
    "keyUrl": "https://authsignal.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 35,
    "docsScore": 40,
    "community": 33,
    "reliability": 42,
    "scalability": 42,
    "description": "Drop-in MFA and passwordless step-up challenges",
    "bestFor": "Teams already on Authsignal or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "authzed-spicedb",
    "name": "AuthZed SpiceDB",
    "category": "auth",
    "website": "https://authzed.com",
    "docs": "https://authzed.com/docs",
    "keyUrl": "https://authzed.com",
    "pricing": "Freemium",
    "freeTier": "Free serverless tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free serverless tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 53,
    "docsScore": 56,
    "community": 50,
    "reliability": 57,
    "scalability": 56,
    "description": "Google Zanzibar-inspired permissions database",
    "bestFor": "Teams already on AuthZed or shopping the authentication category; there is a free tier (Free serverless tier) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python",
      "Java",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "database",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "avalara-avatax",
    "name": "Avalara AvaTax",
    "category": "payments",
    "website": "https://avalara.com",
    "docs": "https://developers.avalara.com/",
    "keyUrl": "https://avalara.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Automated sales tax calculation and filing",
    "bestFor": "Teams already on Avalara or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aws-elemental-mediaconvert",
    "name": "AWS Elemental MediaConvert",
    "category": "storage",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/mediaconvert/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "20 min/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 20 min/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "File-based video transcoding at broadcast quality",
    "bestFor": "Teams already on AWS or shopping the storage & media category; there is a free tier (20 min/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aws-lambda",
    "name": "AWS Lambda",
    "category": "backend",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/lambda/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "1M requests/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1M requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 92,
    "docsScore": 91,
    "community": 87,
    "reliability": 90,
    "scalability": 88,
    "description": "Event-driven serverless compute functions",
    "bestFor": "Teams already on AWS or shopping the database & backend category; there is a free tier (1M requests/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "aws-textract",
    "name": "AWS Textract",
    "category": "ai",
    "website": "https://aws.amazon.com",
    "docs": "https://docs.aws.amazon.com/textract/",
    "keyUrl": "https://aws.amazon.com",
    "pricing": "Usage Based",
    "freeTier": "1k pages/mo free 3mo",
    "pricingNotes": "Usage-based pricing; quoted limit: 1k pages/mo free 3mo. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Extract text, forms, and tables from documents",
    "bestFor": "Teams already on AWS or shopping the ai & machine learning category; there is a free tier (1k pages/mo free 3mo) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "axiom",
    "name": "Axiom",
    "category": "observability",
    "website": "https://axiom.co",
    "docs": "https://docs.axiom.co/",
    "keyUrl": "https://axiom.co",
    "pricing": "Freemium",
    "freeTier": "500GB/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 500GB/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Serverless log and event data platform with APL queries",
    "bestFor": "Teams already on Axiom or shopping the analytics & monitoring category; there is a free tier (500GB/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust",
      "Java"
    ],
    "install": null,
    "caps": [
      "logging",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-ai-content-safety",
    "name": "Azure AI Content Safety",
    "category": "ai",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/ai-services/content-safety/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Freemium",
    "freeTier": "5k text records/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k text records/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Text and image harm detection and moderation",
    "bestFor": "Teams already on Microsoft or shopping the ai & machine learning category; there is a free tier (5k text records/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "moderation",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-ai-search",
    "name": "Azure AI Search",
    "category": "search",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/search/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Managed search with vector, hybrid, and semantic ranking",
    "bestFor": "Teams already on Microsoft or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      ".NET",
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-ai-speech",
    "name": "Azure AI Speech",
    "category": "ai",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/ai-services/speech-service/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Freemium",
    "freeTier": "5 audio hrs/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 5 audio hrs/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "Speech-to-text, TTS, translation, and speaker ID",
    "bestFor": "Teams already on Microsoft or shopping the ai & machine learning category; there is a free tier (5 audio hrs/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET",
      "Java",
      "Go",
      "Swift"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-ai-vision",
    "name": "Azure AI Vision",
    "category": "ai",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/ai-services/computer-vision/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Freemium",
    "freeTier": "5k transactions/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k transactions/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Image analysis, OCR, and spatial analysis APIs",
    "bestFor": "Teams already on Microsoft or shopping the ai & machine learning category; there is a free tier (5k transactions/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-blob-storage",
    "name": "Azure Blob Storage",
    "category": "storage",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/storage/blobs/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Usage Based",
    "freeTier": "5GB free 12 months",
    "pricingNotes": "Usage-based pricing; quoted limit: 5GB free 12 months. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "Massively scalable object storage for unstructured data",
    "bestFor": "Teams already on Microsoft or shopping the storage & media category; there is a free tier (5GB free 12 months) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-cosmos-db",
    "name": "Azure Cosmos DB",
    "category": "backend",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/cosmos-db/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Freemium",
    "freeTier": "1000 RU/s free",
    "pricingNotes": "Freemium pricing; quoted limit: 1000 RU/s free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "Globally distributed multi-model NoSQL database",
    "bestFor": "Teams already on Microsoft or shopping the database & backend category; there is a free tier (1000 RU/s free) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-document-intelligence",
    "name": "Azure Document Intelligence",
    "category": "ai",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/ai-services/document-intelligence/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Freemium",
    "freeTier": "500 pages/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 500 pages/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Prebuilt and custom document extraction models",
    "bestFor": "Teams already on Microsoft or shopping the ai & machine learning category; there is a free tier (500 pages/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-functions",
    "name": "Azure Functions",
    "category": "backend",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/azure-functions/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Usage Based",
    "freeTier": "1M executions/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1M executions/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Event-driven serverless compute on Azure",
    "bestFor": "Teams already on Microsoft or shopping the database & backend category; there is a free tier (1M executions/mo free) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-openai-service",
    "name": "Azure OpenAI Service",
    "category": "ai",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/ai-services/openai/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "Enterprise-hosted OpenAI models with Azure governance",
    "bestFor": "Teams already on Microsoft or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "azure-service-bus",
    "name": "Azure Service Bus",
    "category": "backend",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/service-bus-messaging/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Usage Based",
    "freeTier": "Free tier limited",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier limited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Enterprise message broker with queues and topics",
    "bestFor": "Teams already on Microsoft or shopping the database & backend category; there is a free tier (Free tier limited) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "back4app",
    "name": "Back4App",
    "category": "backend",
    "website": "https://back4app.com",
    "docs": "https://back4app.com/docs",
    "keyUrl": "https://back4app.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Parse Server backend hosting with REST and GraphQL",
    "bestFor": "Teams already on Back4App or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Swift",
      "Kotlin",
      ".NET"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "backblaze-b2",
    "name": "Backblaze B2",
    "category": "storage",
    "website": "https://backblaze.com",
    "docs": "https://www.backblaze.com/apidocs",
    "keyUrl": "https://backblaze.com",
    "pricing": "Usage Based",
    "freeTier": "10GB free",
    "pricingNotes": "Usage-based pricing; quoted limit: 10GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Low-cost S3-compatible cloud object storage",
    "bestFor": "Teams already on Backblaze or shopping the storage & media category; there is a free tier (10GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "PHP"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bandwidth-messaging",
    "name": "Bandwidth Messaging",
    "category": "messaging",
    "website": "https://bandwidth.com",
    "docs": "https://developers.bandwidth.com/",
    "keyUrl": "https://bandwidth.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Enterprise SMS, MMS, and toll-free messaging API",
    "bestFor": "Teams already on Bandwidth or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bandwidth-voice",
    "name": "Bandwidth Voice",
    "category": "media",
    "website": "https://bandwidth.com",
    "docs": "https://developers.bandwidth.com/",
    "keyUrl": "https://bandwidth.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Enterprise-grade programmable voice on an owned network",
    "bestFor": "Teams already on Bandwidth or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "baseten",
    "name": "Baseten",
    "category": "ai",
    "website": "https://baseten.co",
    "docs": "https://docs.baseten.co/",
    "keyUrl": "https://baseten.co",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Dedicated model deployment and inference infrastructure",
    "bestFor": "Teams already on Baseten or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "beehiiv",
    "name": "Beehiiv",
    "category": "messaging",
    "website": "https://beehiiv.com",
    "docs": "https://developers.beehiiv.com/",
    "keyUrl": "https://beehiiv.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Paid plans only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Newsletter publishing, subscribers, and posts API",
    "bestFor": "Teams already on beehiiv or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "belvo",
    "name": "Belvo",
    "category": "payments",
    "website": "https://belvo.com",
    "docs": "https://developers.belvo.com/",
    "keyUrl": "https://belvo.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 37,
    "docsScore": 41,
    "community": 35,
    "reliability": 43,
    "scalability": 44,
    "description": "Latin American open finance data aggregation",
    "bestFor": "Teams already on Belvo or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "beyond-identity",
    "name": "Beyond Identity",
    "category": "auth",
    "website": "https://beyondidentity.com",
    "docs": "https://developers.beyondidentity.com/",
    "keyUrl": "https://beyondidentity.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Plan dependent. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Phishing-resistant passwordless workforce auth",
    "bestFor": "Teams already on Beyond Identity or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Go",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bill-com",
    "name": "Bill.com",
    "category": "payments",
    "website": "https://bill.com",
    "docs": "https://developers.bill.com/",
    "keyUrl": "https://bill.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "AP/AR automation, bill pay, and approvals API",
    "bestFor": "Teams already on BILL or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bitmovin",
    "name": "Bitmovin",
    "category": "storage",
    "website": "https://bitmovin.com",
    "docs": "https://docs.bitmovin.com/",
    "keyUrl": "https://bitmovin.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Video encoding, player, and stream analytics APIs",
    "bestFor": "Teams already on Bitmovin or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "analytics",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bitmovin-player",
    "name": "Bitmovin Player",
    "category": "media",
    "website": "https://bitmovin.com",
    "docs": "https://bitmovin.com/docs/player",
    "keyUrl": "https://bitmovin.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Adaptive video player with analytics API",
    "bestFor": "Teams already on Bitmovin or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "analytics",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bitpay",
    "name": "BitPay",
    "category": "payments",
    "website": "https://bitpay.com",
    "docs": "https://developers.bitpay.com/",
    "keyUrl": "https://bitpay.com",
    "pricing": "Usage Based",
    "freeTier": "Test env free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test env free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Crypto invoicing, payouts, and settlement API",
    "bestFor": "Teams already on BitPay or shopping the payments & billing category; there is a free tier (Test env free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments",
      "subscriptions"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "black-forest-labs-flux",
    "name": "Black Forest Labs FLUX",
    "category": "ai",
    "website": "https://bfl.ai",
    "docs": "https://docs.bfl.ai/",
    "keyUrl": "https://bfl.ai",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "FLUX text-to-image and image editing models",
    "bestFor": "Teams already on Black Forest Labs or shopping the ai & machine learning category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bland-ai",
    "name": "Bland AI",
    "category": "media",
    "website": "https://bland.ai",
    "docs": "https://docs.bland.ai/",
    "keyUrl": "https://bland.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Programmable AI phone calls at scale",
    "bestFor": "Teams already on Bland or shopping the voice & video category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bloomreach-discovery",
    "name": "Bloomreach Discovery",
    "category": "search",
    "website": "https://bloomreach.com",
    "docs": "https://docs.bloomreach.com/",
    "keyUrl": "https://bloomreach.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Ecommerce search, merchandising, and recommendations",
    "bestFor": "Teams already on Bloomreach or shopping the search & vector category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "box",
    "name": "Box",
    "category": "storage",
    "website": "https://box.com",
    "docs": "https://developers.box.com/",
    "keyUrl": "https://box.com",
    "pricing": "Subscription",
    "freeTier": "Free dev account",
    "pricingNotes": "Paid pricing; quoted limit: Free dev account. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Enterprise content management and collaboration API",
    "bestFor": "Teams already on Box or shopping the storage & media category; there is a free tier (Free dev account) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "Swift",
      "Go"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "boxyhq-saml-jackson",
    "name": "BoxyHQ SAML Jackson",
    "category": "auth",
    "website": "https://boxyhq.com",
    "docs": "https://docs.boxyhq.com/",
    "keyUrl": "https://boxyhq.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Open-source SAML and OIDC SSO service",
    "bestFor": "Teams already on BoxyHQ or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "braintree",
    "name": "Braintree",
    "category": "payments",
    "website": "https://braintreepayments.com",
    "docs": "https://developers.braintreepayments.com/",
    "keyUrl": "https://braintreepayments.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Full-stack payments with cards, wallets, and marketplaces",
    "bestFor": "Teams already on PayPal or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "braintrust",
    "name": "Braintrust",
    "category": "ai",
    "website": "https://braintrust.dev",
    "docs": "https://docs.braintrust.dev/",
    "keyUrl": "https://braintrust.dev",
    "pricing": "Freemium",
    "freeTier": "1M spans/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1M spans/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "LLM evaluation, logging, and prompt playground",
    "bestFor": "Teams already on Braintrust or shopping the ai & machine learning category; there is a free tier (1M spans/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "logging"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "brave-search-api",
    "name": "Brave Search API",
    "category": "search",
    "website": "https://brave.com",
    "docs": "https://api-dashboard.search.brave.com/app/documentation",
    "keyUrl": "https://brave.com",
    "pricing": "Freemium",
    "freeTier": "2k queries/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 2k queries/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Independent web, news, and image search index",
    "bestFor": "Teams already on Brave or shopping the search & vector category; there is a free tier (2k queries/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "braze",
    "name": "Braze",
    "category": "messaging",
    "website": "https://braze.com",
    "docs": "https://docs.braze.com/",
    "keyUrl": "https://braze.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Customer engagement across push, email, and in-app",
    "bestFor": "Teams already on Braze or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Swift",
      "Kotlin",
      "Java"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "brevo",
    "name": "Brevo",
    "category": "messaging",
    "website": "https://brevo.com",
    "docs": "https://developers.brevo.com/",
    "keyUrl": "https://brevo.com",
    "pricing": "Freemium",
    "freeTier": "300 emails/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 300 emails/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Email, SMS, and marketing automation (formerly Sendinblue)",
    "bestFor": "Teams already on Brevo or shopping the email & messaging category; there is a free tier (300 emails/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email",
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "brex",
    "name": "Brex",
    "category": "payments",
    "website": "https://brex.com",
    "docs": "https://developers.brex.com/",
    "keyUrl": "https://brex.com",
    "pricing": "Free",
    "freeTier": "Free product",
    "pricingNotes": "Free pricing; quoted limit: Free product. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Corporate card, expense, and treasury APIs",
    "bestFor": "Teams already on Brex or shopping the payments & billing category; there is a free tier (Free product) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bright-data-serp-api",
    "name": "Bright Data SERP API",
    "category": "search",
    "website": "https://brightdata.com",
    "docs": "https://docs.brightdata.com/",
    "keyUrl": "https://brightdata.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Large-scale search engine results collection",
    "bestFor": "Teams already on Bright Data or shopping the search & vector category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "brightcove",
    "name": "Brightcove",
    "category": "storage",
    "website": "https://brightcove.com",
    "docs": "https://apis.support.brightcove.com/",
    "keyUrl": "https://brightcove.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Enterprise online video platform and CMS APIs",
    "bestFor": "Teams already on Brightcove or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "browserbase",
    "name": "Browserbase",
    "category": "ai",
    "website": "https://browserbase.com",
    "docs": "https://docs.browserbase.com/",
    "keyUrl": "https://browserbase.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Managed headless browser infrastructure for AI agents",
    "bestFor": "Teams already on Browserbase or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bugsnag",
    "name": "Bugsnag",
    "category": "observability",
    "website": "https://bugsnag.com",
    "docs": "https://bugsnag.com/api",
    "keyUrl": "https://app.bugsnag.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Application stability monitoring and error reporting",
    "bestFor": "Teams already on SmartBear or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "error_monitoring"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "builder-io",
    "name": "Builder.io",
    "category": "backend",
    "website": "https://builder.io",
    "docs": "https://builder.io/c/docs",
    "keyUrl": "https://builder.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Visual headless CMS with content and design APIs",
    "bestFor": "Teams already on Builder.io or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bunny-net",
    "name": "Bunny.net",
    "category": "storage",
    "website": "https://bunny.net",
    "docs": "https://docs.bunny.net/",
    "keyUrl": "https://bunny.net",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: $1/mo minimum. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "CDN, image optimization, video streaming, and storage",
    "bestFor": "Teams already on Bunny or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "cdn",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "buttercms",
    "name": "ButterCMS",
    "category": "backend",
    "website": "https://buttercms.com",
    "docs": "https://buttercms.com/docs",
    "keyUrl": "https://buttercms.com",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Headless CMS for blogs and marketing pages",
    "bestFor": "Teams already on ButterCMS or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "bytescale",
    "name": "Bytescale",
    "category": "storage",
    "website": "https://bytescale.com",
    "docs": "https://docs.bytescale.com/",
    "keyUrl": "https://bytescale.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "File upload, image processing, and CDN API",
    "bestFor": "Teams already on Bytescale or shopping the storage & media category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "cdn",
      "file_upload"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "calibre",
    "name": "Calibre",
    "category": "observability",
    "website": "https://calibreapp.com",
    "docs": "https://docs.calibreapp.com/",
    "keyUrl": "https://calibreapp.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Automated web performance and accessibility monitoring",
    "bestFor": "Teams already on Calibre or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "callrail",
    "name": "CallRail",
    "category": "media",
    "website": "https://callrail.com",
    "docs": "https://developers.callrail.com/",
    "keyUrl": "https://callrail.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Call tracking, recording, and attribution API",
    "bestFor": "Teams already on CallRail or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "analytics",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "camunda",
    "name": "Camunda",
    "category": "backend",
    "website": "https://camunda.com",
    "docs": "https://docs.camunda.com/",
    "keyUrl": "https://camunda.com",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "BPMN process orchestration and decision automation",
    "bestFor": "Teams already on Camunda or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Java",
      "JavaScript",
      "Python",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cartesia",
    "name": "Cartesia",
    "category": "ai",
    "website": "https://cartesia.ai",
    "docs": "https://docs.cartesia.ai/",
    "keyUrl": "https://cartesia.ai",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Ultra-low-latency Sonic text-to-speech API",
    "bestFor": "Teams already on Cartesia or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "casdoor",
    "name": "Casdoor",
    "category": "auth",
    "website": "https://casdoor.org",
    "docs": "https://casdoor.org/docs",
    "keyUrl": "https://casdoor.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Open-source UI-first IAM supporting OAuth and SAML",
    "bestFor": "Teams already on Casbin or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Java",
      "Python"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cashfree-payments",
    "name": "Cashfree Payments",
    "category": "payments",
    "website": "https://cashfree.com",
    "docs": "https://cashfree.com/docs",
    "keyUrl": "https://cashfree.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 55,
    "docsScore": 58,
    "community": 52,
    "reliability": 59,
    "scalability": 58,
    "description": "Indian payments, payouts, and verification suite",
    "bestFor": "Teams already on Cashfree or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "castle",
    "name": "Castle",
    "category": "auth",
    "website": "https://castle.io",
    "docs": "https://docs.castle.io/",
    "keyUrl": "https://castle.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Account takeover protection and risk scoring",
    "bestFor": "Teams already on Castle or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cdn77",
    "name": "CDN77",
    "category": "storage",
    "website": "https://cdn77.com",
    "docs": "https://client.cdn77.com/support/api/version/2.0",
    "keyUrl": "https://cdn77.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Global CDN with resource management API",
    "bestFor": "Teams already on CDN77 or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "cdn"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "census",
    "name": "Census",
    "category": "observability",
    "website": "https://getcensus.com",
    "docs": "https://docs.getcensus.com/",
    "keyUrl": "https://getcensus.com",
    "pricing": "Subscription",
    "freeTier": "Free tier available",
    "pricingNotes": "Paid pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Reverse ETL and data activation platform API",
    "bestFor": "Teams already on Census or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cerbos-hub",
    "name": "Cerbos Hub",
    "category": "auth",
    "website": "https://cerbos.dev",
    "docs": "https://cerbos.dev/docs",
    "keyUrl": "https://cerbos.dev",
    "pricing": "Freemium",
    "freeTier": "Self-host free",
    "pricingNotes": "Freemium pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 49,
    "docsScore": 52,
    "community": 47,
    "reliability": 54,
    "scalability": 53,
    "description": "Decoupled stateless authorization policy engine",
    "bestFor": "Teams already on Cerbos or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cerebras-inference",
    "name": "Cerebras Inference",
    "category": "ai",
    "website": "https://cerebras.ai",
    "docs": "https://inference-docs.cerebras.ai/",
    "keyUrl": "https://cerebras.ai",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Wafer-scale ultra-fast open model inference",
    "bestFor": "Teams already on Cerebras or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "chargebee",
    "name": "Chargebee",
    "category": "payments",
    "website": "https://chargebee.com",
    "docs": "https://chargebee.com/docs",
    "keyUrl": "https://chargebee.com",
    "pricing": "Subscription",
    "freeTier": "Free up to $250k ARR",
    "pricingNotes": "Paid pricing; quoted limit: Free up to $250k ARR. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Subscription billing, revenue recognition, and retention",
    "bestFor": "Teams already on Chargebee or shopping the payments & billing category; there is a free tier (Free up to $250k ARR) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby",
      "Go"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "checkly",
    "name": "Checkly",
    "category": "observability",
    "website": "https://checklyhq.com",
    "docs": "https://checklyhq.com/docs",
    "keyUrl": "https://checklyhq.com",
    "pricing": "Freemium",
    "freeTier": "Free hobby plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free hobby plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "API and browser synthetic monitoring as code",
    "bestFor": "Teams already on Checkly or shopping the analytics & monitoring category; there is a free tier (Free hobby plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "checkout-com",
    "name": "Checkout.com",
    "category": "payments",
    "website": "https://checkout.com",
    "docs": "https://checkout.com/docs",
    "keyUrl": "https://checkout.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Enterprise payment processing and fraud tooling",
    "bestFor": "Teams already on Checkout.com or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "chroma",
    "name": "Chroma",
    "category": "search",
    "website": "https://trychroma.com",
    "docs": "https://trychroma.com/docs",
    "keyUrl": "https://trychroma.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Open-source embedding database for AI applications",
    "bestFor": "Teams already on Chroma or shopping the search & vector category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Rust"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "database",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "chronosphere",
    "name": "Chronosphere",
    "category": "observability",
    "website": "https://chronosphere.io",
    "docs": "https://docs.chronosphere.io/",
    "keyUrl": "https://chronosphere.io",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Cloud-native observability with cost control",
    "bestFor": "Teams already on Chronosphere or shopping the analytics & monitoring category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Go",
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "circle",
    "name": "Circle",
    "category": "payments",
    "website": "https://circle.com",
    "docs": "https://developers.circle.com/",
    "keyUrl": "https://circle.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "USDC minting, payments, and programmable wallets",
    "bestFor": "Teams already on Circle or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Kotlin",
      "Swift"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "clarifai",
    "name": "Clarifai",
    "category": "ai",
    "website": "https://clarifai.com",
    "docs": "https://docs.clarifai.com/",
    "keyUrl": "https://clarifai.com",
    "pricing": "Freemium",
    "freeTier": "1k operations/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k operations/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Computer vision, NLP, and model orchestration platform",
    "bestFor": "Teams already on Clarifai or shopping the ai & machine learning category; there is a free tier (1k operations/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "clickatell",
    "name": "Clickatell",
    "category": "messaging",
    "website": "https://clickatell.com",
    "docs": "https://developers.clickatell.com/",
    "keyUrl": "https://clickatell.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Global SMS gateway and chat commerce APIs",
    "bestFor": "Teams already on Clickatell or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "clickhouse-cloud",
    "name": "ClickHouse Cloud",
    "category": "backend",
    "website": "https://clickhouse.com",
    "docs": "https://clickhouse.com/docs",
    "keyUrl": "https://clickhouse.com",
    "pricing": "Freemium",
    "freeTier": "$300 free credit",
    "pricingNotes": "Freemium pricing; quoted limit: $300 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Columnar OLAP database for real-time analytics",
    "bestFor": "Teams already on ClickHouse or shopping the database & backend category; there is a free tier ($300 free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java",
      ".NET",
      "Rust"
    ],
    "install": null,
    "caps": [
      "realtime",
      "analytics",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "clicksend",
    "name": "ClickSend",
    "category": "messaging",
    "website": "https://clicksend.com",
    "docs": "https://developers.clicksend.com/",
    "keyUrl": "https://clicksend.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "SMS, MMS, voice, fax, and post via one API",
    "bestFor": "Teams already on ClickSend or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "clipdrop",
    "name": "Clipdrop",
    "category": "storage",
    "website": "https://clipdrop.co",
    "docs": "https://clipdrop.co/apis/docs",
    "keyUrl": "https://clipdrop.co",
    "pricing": "Usage Based",
    "freeTier": "100 credits free",
    "pricingNotes": "Usage-based pricing; quoted limit: 100 credits free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Image cleanup, upscaling, and relighting APIs",
    "bestFor": "Teams already on Jasper or shopping the storage & media category; there is a free tier (100 credits free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloud-firestore",
    "name": "Cloud Firestore",
    "category": "backend",
    "website": "https://firebase.google.com",
    "docs": "https://firebase.google.com/docs/firestore",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "50k reads/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 50k reads/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 88,
    "docsScore": 87,
    "community": 84,
    "reliability": 87,
    "scalability": 84,
    "description": "Serverless document database with realtime listeners",
    "bestFor": "Teams already on Google or shopping the database & backend category; there is a free tier (50k reads/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "Swift",
      "Kotlin",
      "Dart"
    ],
    "install": null,
    "caps": [
      "realtime",
      "database",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudamqp",
    "name": "CloudAMQP",
    "category": "backend",
    "website": "https://cloudamqp.com",
    "docs": "https://cloudamqp.com/docs",
    "keyUrl": "https://cloudamqp.com",
    "pricing": "Freemium",
    "freeTier": "Free little lemur plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free little lemur plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Managed RabbitMQ and LavinMQ as a service",
    "bestFor": "Teams already on 84codes or shopping the database & backend category; there is a free tier (Free little lemur plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudconvert",
    "name": "CloudConvert",
    "category": "storage",
    "website": "https://cloudconvert.com",
    "docs": "https://cloudconvert.com/api/v2",
    "keyUrl": "https://cloudconvert.com",
    "pricing": "Usage Based",
    "freeTier": "25 conversions/day free",
    "pricingNotes": "Usage-based pricing; quoted limit: 25 conversions/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Convert files between 200+ formats via API",
    "bestFor": "Teams already on CloudConvert or shopping the storage & media category; there is a free tier (25 conversions/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-d1",
    "name": "Cloudflare D1",
    "category": "backend",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Freemium",
    "freeTier": "5M rows read/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 5M rows read/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Serverless SQLite database at the edge",
    "bestFor": "Teams already on Cloudflare or shopping the database & backend category; there is a free tier (5M rows read/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "hosting",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-durable-objects",
    "name": "Cloudflare Durable Objects",
    "category": "backend",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Usage Based",
    "freeTier": "Free tier included",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier included. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Stateful serverless coordination primitives",
    "bestFor": "Teams already on Cloudflare or shopping the database & backend category; there is a free tier (Free tier included) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-images",
    "name": "Cloudflare Images",
    "category": "storage",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: $5/mo per 100k. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Image storage, resizing, and delivery at the edge",
    "bestFor": "Teams already on Cloudflare or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "cdn"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-realtime",
    "name": "Cloudflare Realtime",
    "category": "media",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Usage Based",
    "freeTier": "Free tier available",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Serverless WebRTC SFU and TURN at the edge",
    "bestFor": "Teams already on Cloudflare or shopping the voice & video category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-stream",
    "name": "Cloudflare Stream",
    "category": "storage",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: $5/1000 min. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Video encoding, storage, and adaptive delivery",
    "bestFor": "Teams already on Cloudflare or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-stream-live",
    "name": "Cloudflare Stream Live",
    "category": "media",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: $5/1000 min. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Live video ingest and low-latency HLS delivery",
    "bestFor": "Teams already on Cloudflare or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-turnstile",
    "name": "Cloudflare Turnstile",
    "category": "auth",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Free",
    "freeTier": "Free unlimited",
    "pricingNotes": "Free pricing; quoted limit: Free unlimited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Invisible CAPTCHA alternative for bot verification",
    "bestFor": "Teams already on Cloudflare or shopping the authentication category; there is a free tier (Free unlimited) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-workers",
    "name": "Cloudflare Workers",
    "category": "backend",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Freemium",
    "freeTier": "100k requests/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 100k requests/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Serverless JavaScript and WASM at the edge",
    "bestFor": "Teams already on Cloudflare or shopping the database & backend category; there is a free tier (100k requests/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Rust"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-workers-ai",
    "name": "Cloudflare Workers AI",
    "category": "ai",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Freemium",
    "freeTier": "10k neurons/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k neurons/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Serverless inference for open models at the edge",
    "bestFor": "Teams already on Cloudflare or shopping the ai & machine learning category; there is a free tier (10k neurons/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudflare-workers-kv",
    "name": "Cloudflare Workers KV",
    "category": "backend",
    "website": "https://cloudflare.com",
    "docs": "https://developers.cloudflare.com/",
    "keyUrl": "https://dash.cloudflare.com",
    "pricing": "Freemium",
    "freeTier": "100k reads/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 100k reads/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Globally distributed low-latency key-value store",
    "bestFor": "Teams already on Cloudflare or shopping the database & backend category; there is a free tier (100k reads/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "caching"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cloudmailin",
    "name": "CloudMailin",
    "category": "messaging",
    "website": "https://cloudmailin.com",
    "docs": "https://cloudmailin.com/docs",
    "keyUrl": "https://cloudmailin.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Inbound email parsing and outbound relay API",
    "bestFor": "Teams already on CloudMailin or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cockroachdb-cloud",
    "name": "CockroachDB Cloud",
    "category": "backend",
    "website": "https://cockroachlabs.com",
    "docs": "https://docs.cockroachlabs.com/",
    "keyUrl": "https://cockroachlabs.com",
    "pricing": "Freemium",
    "freeTier": "Free serverless tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free serverless tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Distributed SQL with global consistency",
    "bestFor": "Teams already on Cockroach Labs or shopping the database & backend category; there is a free tier (Free serverless tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "coconut",
    "name": "Coconut",
    "category": "storage",
    "website": "https://coconut.co",
    "docs": "https://docs.coconut.co/",
    "keyUrl": "https://coconut.co",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Cloud video and audio encoding API",
    "bestFor": "Teams already on Coconut or shopping the storage & media category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cohere",
    "name": "Cohere",
    "category": "ai",
    "website": "https://cohere.com",
    "docs": "https://docs.cohere.com/",
    "keyUrl": "https://dashboard.cohere.com/api-keys",
    "pricing": "Freemium",
    "freeTier": "Free trial keys",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial keys. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 78,
    "docsScore": 78,
    "community": 74,
    "reliability": 78,
    "scalability": 76,
    "description": "Command models, embeddings, rerank, and RAG APIs",
    "bestFor": "Teams already on Cohere or shopping the ai & machine learning category; there is a free tier (Free trial keys) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "vector_search",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cohere-embed",
    "name": "Cohere Embed",
    "category": "search",
    "website": "https://cohere.com",
    "docs": "https://cohere.com/reference/embed",
    "keyUrl": "https://dashboard.cohere.com/api-keys",
    "pricing": "Freemium",
    "freeTier": "Free trial keys",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial keys. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Multilingual and multimodal embedding models",
    "bestFor": "Teams already on Cohere or shopping the search & vector category; there is a free tier (Free trial keys) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cohere-rerank",
    "name": "Cohere Rerank",
    "category": "search",
    "website": "https://cohere.com",
    "docs": "https://cohere.com/reference/rerank",
    "keyUrl": "https://dashboard.cohere.com/api-keys",
    "pricing": "Freemium",
    "freeTier": "Free trial keys",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial keys. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Cross-encoder reranking for retrieval relevance",
    "bestFor": "Teams already on Cohere or shopping the search & vector category; there is a free tier (Free trial keys) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "coinbase-commerce",
    "name": "Coinbase Commerce",
    "category": "payments",
    "website": "https://commerce.coinbase.com",
    "docs": "https://commerce.coinbase.com/docs",
    "keyUrl": "https://commerce.coinbase.com",
    "pricing": "Usage Based",
    "freeTier": "1% fee",
    "pricingNotes": "Usage-based pricing; quoted limit: 1% fee. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Accept cryptocurrency payments as a merchant",
    "bestFor": "Teams already on Coinbase or shopping the payments & billing category; there is a free tier (1% fee) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments",
      "currency_fx"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "column",
    "name": "Column",
    "category": "payments",
    "website": "https://column.com",
    "docs": "https://docs.column.com/",
    "keyUrl": "https://column.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Developer-first nationally chartered bank API",
    "bestFor": "Teams already on Column or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cometchat",
    "name": "CometChat",
    "category": "messaging",
    "website": "https://cometchat.com",
    "docs": "https://cometchat.com/docs",
    "keyUrl": "https://cometchat.com",
    "pricing": "Freemium",
    "freeTier": "Free dev plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Prebuilt chat, voice, and video UI kits with APIs",
    "bestFor": "Teams already on CometChat or shopping the email & messaging category; there is a free tier (Free dev plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      "Swift",
      "Kotlin",
      "Dart",
      ".NET"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "composio",
    "name": "Composio",
    "category": "ai",
    "website": "https://composio.dev",
    "docs": "https://docs.composio.dev/",
    "keyUrl": "https://composio.dev",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Tool and integration layer connecting agents to 250+ apps",
    "bestFor": "Teams already on Composio or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "conekta",
    "name": "Conekta",
    "category": "payments",
    "website": "https://conekta.com",
    "docs": "https://developers.conekta.com/",
    "keyUrl": "https://conekta.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 33,
    "docsScore": 38,
    "community": 31,
    "reliability": 40,
    "scalability": 40,
    "description": "Mexican payments including OXXO and SPEI",
    "bestFor": "Teams already on Conekta or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Python",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "configcat",
    "name": "ConfigCat",
    "category": "observability",
    "website": "https://configcat.com",
    "docs": "https://docs.configcat.com/",
    "keyUrl": "https://configcat.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Hosted feature flag service with 10-minute setup",
    "bestFor": "Teams already on ConfigCat or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Kotlin",
      "Swift",
      "Dart"
    ],
    "install": null,
    "caps": [
      "feature_flags"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "confluent-cloud",
    "name": "Confluent Cloud",
    "category": "backend",
    "website": "https://confluent.io",
    "docs": "https://confluent.io/docs",
    "keyUrl": "https://confluent.io",
    "pricing": "Usage Based",
    "freeTier": "$400 free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: $400 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Fully managed Apache Kafka with REST proxy",
    "bestFor": "Teams already on Confluent or shopping the database & backend category; there is a free tier ($400 free credit) to try it on.",
    "sdk": [
      "Java",
      "Python",
      "JavaScript",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "constructor",
    "name": "Constructor",
    "category": "search",
    "website": "https://constructor.com",
    "docs": "https://docs.constructor.com/",
    "keyUrl": "https://constructor.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "AI product discovery and ecommerce search API",
    "bestFor": "Teams already on Constructor or shopping the search & vector category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "contentful",
    "name": "Contentful",
    "category": "backend",
    "website": "https://contentful.com",
    "docs": "https://developers.contentful.com/",
    "keyUrl": "https://contentful.com",
    "pricing": "Freemium",
    "freeTier": "Free community tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free community tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "API-first headless CMS with delivery and management APIs",
    "bestFor": "Teams already on Contentful or shopping the database & backend category; there is a free tier (Free community tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET",
      "Swift"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "contentstack",
    "name": "Contentstack",
    "category": "backend",
    "website": "https://contentstack.com",
    "docs": "https://docs.contentstack.com/",
    "keyUrl": "https://contentstack.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Enterprise headless CMS and composable DXP APIs",
    "bestFor": "Teams already on Contentstack or shopping the database & backend category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "convertapi",
    "name": "ConvertAPI",
    "category": "storage",
    "website": "https://convertapi.com",
    "docs": "https://convertapi.com/doc",
    "keyUrl": "https://convertapi.com",
    "pricing": "Freemium",
    "freeTier": "Free trial credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Document, image, and web conversion API",
    "bestFor": "Teams already on ConvertAPI or shopping the storage & media category; there is a free tier (Free trial credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "coralogix",
    "name": "Coralogix",
    "category": "observability",
    "website": "https://coralogix.com",
    "docs": "https://docs.coralogix.com/",
    "keyUrl": "https://coralogix.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Log, metric, and trace analytics without indexing",
    "bestFor": "Teams already on Coralogix or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "logging",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "corbado",
    "name": "Corbado",
    "category": "auth",
    "website": "https://corbado.com",
    "docs": "https://corbado.com/docs",
    "keyUrl": "https://corbado.com",
    "pricing": "Freemium",
    "freeTier": "Free dev tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Passkey-first authentication with device detection",
    "bestFor": "Teams already on Corbado or shopping the authentication category; there is a free tier (Free dev tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Go",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cosmic",
    "name": "Cosmic",
    "category": "backend",
    "website": "https://cosmicjs.com",
    "docs": "https://docs.cosmicjs.com/",
    "keyUrl": "https://cosmicjs.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Headless CMS with REST and GraphQL content APIs",
    "bestFor": "Teams already on Cosmic or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "countly",
    "name": "Countly",
    "category": "observability",
    "website": "https://count.ly",
    "docs": "https://count.ly/docs",
    "keyUrl": "https://count.ly",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Open-source product analytics and crash reporting",
    "bestFor": "Teams already on Countly or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native",
      "Flutter",
      ".NET"
    ],
    "install": null,
    "caps": [
      "error_monitoring",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "courier",
    "name": "Courier",
    "category": "messaging",
    "website": "https://courier.com",
    "docs": "https://courier.com/docs",
    "keyUrl": "https://courier.com",
    "pricing": "Freemium",
    "freeTier": "10k notifications/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k notifications/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Multi-channel notification orchestration and templates",
    "bestFor": "Teams already on Courier or shopping the email & messaging category; there is a free tier (10k notifications/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "coveo",
    "name": "Coveo",
    "category": "search",
    "website": "https://coveo.com",
    "docs": "https://docs.coveo.com/",
    "keyUrl": "https://coveo.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "AI-powered enterprise search and relevance platform",
    "bestFor": "Teams already on Coveo or shopping the search & vector category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cribl",
    "name": "Cribl",
    "category": "observability",
    "website": "https://cribl.io",
    "docs": "https://docs.cribl.io/",
    "keyUrl": "https://cribl.io",
    "pricing": "Freemium",
    "freeTier": "1TB/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 1TB/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Observability data pipeline routing and reduction",
    "bestFor": "Teams already on Cribl or shopping the analytics & monitoring category; there is a free tier (1TB/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "maps_location",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "crisp",
    "name": "Crisp",
    "category": "messaging",
    "website": "https://crisp.chat",
    "docs": "https://docs.crisp.chat/",
    "keyUrl": "https://crisp.chat",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Live chat, chatbot, and shared inbox APIs",
    "bestFor": "Teams already on Crisp or shopping the email & messaging category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email",
      "support_chat"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cronitor",
    "name": "Cronitor",
    "category": "observability",
    "website": "https://cronitor.io",
    "docs": "https://docs.cronitor.io/",
    "keyUrl": "https://cronitor.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Cron job, uptime, and heartbeat monitoring API",
    "bestFor": "Teams already on Cronitor or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Ruby",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cube",
    "name": "Cube",
    "category": "observability",
    "website": "https://cube.dev",
    "docs": "https://cube.dev/docs",
    "keyUrl": "https://cube.dev",
    "pricing": "Open Source",
    "freeTier": "Free tier available",
    "pricingNotes": "Open Source pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Semantic layer and headless BI API for data apps",
    "bestFor": "Teams already on Cube Dev or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "currencycloud",
    "name": "Currencycloud",
    "category": "payments",
    "website": "https://currencycloud.com",
    "docs": "https://developers.currencycloud.com/",
    "keyUrl": "https://currencycloud.com",
    "pricing": "Subscription",
    "freeTier": "Demo env free",
    "pricingNotes": "Paid pricing; quoted limit: Demo env free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 43,
    "docsScore": 47,
    "community": 41,
    "reliability": 49,
    "scalability": 48,
    "description": "Cross-border FX and payment infrastructure",
    "bestFor": "Teams already on Visa or shopping the payments & billing category; there is a free tier (Demo env free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments",
      "currency_fx"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "customer-io",
    "name": "Customer.io",
    "category": "messaging",
    "website": "https://customer.io",
    "docs": "https://customer.io/docs",
    "keyUrl": "https://customer.io",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Behavioral messaging across email, push, SMS, and in-app",
    "bestFor": "Teams already on Customer.io or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "email",
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "cybersource",
    "name": "Cybersource",
    "category": "payments",
    "website": "https://cybersource.com",
    "docs": "https://developers.cybersource.com/",
    "keyUrl": "https://cybersource.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 61,
    "docsScore": 63,
    "community": 58,
    "reliability": 64,
    "scalability": 63,
    "description": "Global payment management and fraud screening",
    "bestFor": "Teams already on Visa or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "d-id",
    "name": "D-ID",
    "category": "ai",
    "website": "https://d-id.com",
    "docs": "https://docs.d-id.com/",
    "keyUrl": "https://d-id.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credits",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Talking avatar and photo animation API",
    "bestFor": "Teams already on D-ID or shopping the ai & machine learning category; there is a free tier (Free trial credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dacast",
    "name": "Dacast",
    "category": "storage",
    "website": "https://dacast.com",
    "docs": "https://developers.dacast.com/",
    "keyUrl": "https://dacast.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Live streaming and video-on-demand platform API",
    "bestFor": "Teams already on Dacast or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "databricks",
    "name": "Databricks",
    "category": "backend",
    "website": "https://databricks.com",
    "docs": "https://docs.databricks.com/",
    "keyUrl": "https://databricks.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Lakehouse platform with SQL, ML, and jobs APIs",
    "bestFor": "Teams already on Databricks or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "Scala"
    ],
    "install": null,
    "caps": [
      "database",
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "datadog",
    "name": "Datadog",
    "category": "observability",
    "website": "https://datadoghq.com",
    "docs": "https://docs.datadoghq.com/",
    "keyUrl": "https://app.datadoghq.com/organization-settings/api-keys",
    "pricing": "Subscription",
    "freeTier": "14-day free trial",
    "pricingNotes": "Paid pricing; quoted limit: 14-day free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "Infrastructure, APM, logs, and RUM monitoring APIs",
    "bestFor": "Teams already on Datadog or shopping the analytics & monitoring category; there is a free tier (14-day free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "error_monitoring"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "datadog-rum",
    "name": "Datadog RUM",
    "category": "observability",
    "website": "https://datadoghq.com",
    "docs": "https://datadoghq.com/real_user_monitoring/",
    "keyUrl": "https://app.datadoghq.com/organization-settings/api-keys",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Real user monitoring for web and mobile applications",
    "bestFor": "Teams already on Datadog or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native",
      "Flutter"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dataforseo",
    "name": "DataForSEO",
    "category": "search",
    "website": "https://dataforseo.com",
    "docs": "https://docs.dataforseo.com/",
    "keyUrl": "https://dataforseo.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "SERP, keyword, backlink, and on-page data APIs",
    "bestFor": "Teams already on DataForSEO or shopping the search & vector category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "datarobot",
    "name": "DataRobot",
    "category": "ai",
    "website": "https://datarobot.com",
    "docs": "https://docs.datarobot.com/",
    "keyUrl": "https://datarobot.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Automated machine learning and model deployment API",
    "bestFor": "Teams already on DataRobot or shopping the ai & machine learning category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "R"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "datocms",
    "name": "DatoCMS",
    "category": "backend",
    "website": "https://datocms.com",
    "docs": "https://www.datocms.com/docs",
    "keyUrl": "https://datocms.com",
    "pricing": "Freemium",
    "freeTier": "Free developer plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free developer plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Headless CMS with GraphQL content delivery API",
    "bestFor": "Teams already on DatoCMS or shopping the database & backend category; there is a free tier (Free developer plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "cdn",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "debugbear",
    "name": "DebugBear",
    "category": "observability",
    "website": "https://debugbear.com",
    "docs": "https://docs.debugbear.com/",
    "keyUrl": "https://debugbear.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Continuous site speed and Core Web Vitals monitoring",
    "bestFor": "Teams already on DebugBear or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "deepgram-voice-agent",
    "name": "Deepgram Voice Agent",
    "category": "media",
    "website": "https://deepgram.com",
    "docs": "https://deepgram.com/docs/voice-agent",
    "keyUrl": "https://console.deepgram.com",
    "pricing": "Usage Based",
    "freeTier": "$200 free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: $200 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Unified speech-to-speech agent API with STT and TTS",
    "bestFor": "Teams already on Deepgram or shopping the voice & video category; there is a free tier ($200 free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "websocket",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "deepinfra",
    "name": "DeepInfra",
    "category": "ai",
    "website": "https://deepinfra.com",
    "docs": "https://deepinfra.com/docs",
    "keyUrl": "https://deepinfra.com",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Low-cost serverless inference for open models",
    "bestFor": "Teams already on DeepInfra or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "deepseek-api",
    "name": "DeepSeek API",
    "category": "ai",
    "website": "https://deepseek.com",
    "docs": "https://api-docs.deepseek.com/",
    "keyUrl": "https://deepseek.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Cost-efficient reasoning and chat models",
    "bestFor": "Teams already on DeepSeek or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "deezer-api",
    "name": "Deezer API",
    "category": "storage",
    "website": "https://deezer.com",
    "docs": "https://developers.deezer.com/",
    "keyUrl": "https://deezer.com",
    "pricing": "Free",
    "freeTier": "50 req/5s",
    "pricingNotes": "Free pricing; quoted limit: 50 req/5s. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Music catalog, playlists, and user library access",
    "bestFor": "Teams already on Deezer or shopping the storage & media category; there is a free tier (50 req/5s) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "deno-deploy",
    "name": "Deno Deploy",
    "category": "backend",
    "website": "https://deno.com",
    "docs": "https://deno.com/deploy/manual",
    "keyUrl": "https://deno.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Globally distributed JavaScript and TypeScript runtime",
    "bestFor": "Teams already on Deno or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "descope",
    "name": "Descope",
    "category": "auth",
    "website": "https://descope.com",
    "docs": "https://descope.com/docs",
    "keyUrl": "https://descope.com",
    "pricing": "Freemium",
    "freeTier": "7.5k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 7.5k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 63,
    "docsScore": 65,
    "community": 60,
    "reliability": 66,
    "scalability": 64,
    "description": "Drag-and-drop auth flows with passkeys and MFA",
    "bestFor": "Teams already on Descope or shopping the authentication category; there is a free tier (7.5k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dgraph",
    "name": "Dgraph",
    "category": "backend",
    "website": "https://dgraph.io",
    "docs": "https://docs.dgraph.io/",
    "keyUrl": "https://dgraph.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Distributed graph database with GraphQL-native API",
    "bestFor": "Teams already on Hypermode or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dialpad",
    "name": "Dialpad",
    "category": "media",
    "website": "https://dialpad.com",
    "docs": "https://developers.dialpad.com/",
    "keyUrl": "https://dialpad.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "AI-powered business phone and contact center API",
    "bestFor": "Teams already on Dialpad or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "didww",
    "name": "DIDWW",
    "category": "media",
    "website": "https://didww.com",
    "docs": "https://developers.didww.com/",
    "keyUrl": "https://didww.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per use. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 20,
    "docsScore": 26,
    "community": 19,
    "reliability": 29,
    "scalability": 30,
    "description": "Global DID numbers and SIP trunking API",
    "bestFor": "Teams already on DIDWW or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Ruby",
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "diffbot",
    "name": "Diffbot",
    "category": "ai",
    "website": "https://diffbot.com",
    "docs": "https://docs.diffbot.com/",
    "keyUrl": "https://diffbot.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Web page extraction and knowledge graph API",
    "bestFor": "Teams already on Diffbot or shopping the ai & machine learning category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "digitalocean-spaces",
    "name": "DigitalOcean Spaces",
    "category": "storage",
    "website": "https://digitalocean.com",
    "docs": "https://digitalocean.com/docs/products/spaces",
    "keyUrl": "https://cloud.digitalocean.com/account/api/tokens",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: $5/mo minimum. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "S3-compatible object storage with built-in CDN",
    "bestFor": "Teams already on DigitalOcean or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "cdn",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "directus",
    "name": "Directus",
    "category": "backend",
    "website": "https://directus.io",
    "docs": "https://directus.io/docs",
    "keyUrl": "https://directus.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Open-source headless CMS and data platform for SQL",
    "bestFor": "Teams already on Directus or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Dart"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "discord-api",
    "name": "Discord API",
    "category": "messaging",
    "website": "https://discord.com",
    "docs": "https://discord.com/developers/docs",
    "keyUrl": "https://discord.com",
    "pricing": "Free",
    "freeTier": "50 req/s global",
    "pricingNotes": "Free pricing; quoted limit: 50 req/s global. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "Bots, messages, guilds, and voice channel management",
    "bestFor": "Teams already on Discord or shopping the email & messaging category; there is a free tier (50 req/s global) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "Rust"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dlocal",
    "name": "dLocal",
    "category": "payments",
    "website": "https://dlocal.com",
    "docs": "https://developers.dlocal.com/",
    "keyUrl": "https://dlocal.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Emerging-market payins, payouts, and FX",
    "bestFor": "Teams already on dLocal or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments",
      "currency_fx"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "docraptor",
    "name": "DocRaptor",
    "category": "storage",
    "website": "https://docraptor.com",
    "docs": "https://docraptor.com/documentation",
    "keyUrl": "https://docraptor.com",
    "pricing": "Freemium",
    "freeTier": "Unlimited test docs",
    "pricingNotes": "Freemium pricing; quoted limit: Unlimited test docs. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "HTML to PDF and XLS conversion powered by PrinceXML",
    "bestFor": "Teams already on Expected Behavior or shopping the storage & media category; there is a free tier (Unlimited test docs) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "docusign-esignature",
    "name": "DocuSign eSignature",
    "category": "storage",
    "website": "https://docusign.com",
    "docs": "https://developers.docusign.com/",
    "keyUrl": "https://docusign.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Electronic signature workflows and envelope management",
    "bestFor": "Teams already on DocuSign or shopping the storage & media category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dolby-io",
    "name": "Dolby.io",
    "category": "media",
    "website": "https://dolby.io",
    "docs": "https://docs.dolby.io/",
    "keyUrl": "https://dolby.io",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Real-time streaming, media processing, and audio APIs",
    "bestFor": "Teams already on Dolby or shopping the voice & video category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "realtime",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "doofinder",
    "name": "Doofinder",
    "category": "search",
    "website": "https://doofinder.com",
    "docs": "https://docs.doofinder.com/",
    "keyUrl": "https://doofinder.com",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Ecommerce site search and merchandising API",
    "bestFor": "Teams already on Doofinder or shopping the search & vector category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Python"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dots",
    "name": "Dots",
    "category": "payments",
    "website": "https://dots.dev",
    "docs": "https://docs.dots.dev/",
    "keyUrl": "https://dots.dev",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 25,
    "docsScore": 31,
    "community": 24,
    "reliability": 33,
    "scalability": 34,
    "description": "Embedded payouts and 1099 tax compliance API",
    "bestFor": "Teams already on Dots or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dragonfly-cloud",
    "name": "Dragonfly Cloud",
    "category": "backend",
    "website": "https://dragonflydb.io",
    "docs": "https://dragonflydb.io/docs",
    "keyUrl": "https://dragonflydb.io",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Redis-compatible in-memory datastore with vertical scaling",
    "bestFor": "Teams already on DragonflyDB or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "caching",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dropbox-api",
    "name": "Dropbox API",
    "category": "storage",
    "website": "https://dropbox.com",
    "docs": "https://developers.dropbox.com/",
    "keyUrl": "https://dropbox.com",
    "pricing": "Freemium",
    "freeTier": "Rate limited per app",
    "pricingNotes": "Freemium pricing; quoted limit: Rate limited per app. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Cloud file storage, sharing, and Paper docs",
    "bestFor": "Teams already on Dropbox or shopping the storage & media category; there is a free tier (Rate limited per app) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dropbox-sign",
    "name": "Dropbox Sign",
    "category": "storage",
    "website": "https://dropbox.com",
    "docs": "https://developers.hellosign.com/",
    "keyUrl": "https://dropbox.com",
    "pricing": "Subscription",
    "freeTier": "Test mode free",
    "pricingNotes": "Paid pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "E-signature API formerly known as HelloSign",
    "bestFor": "Teams already on Dropbox or shopping the storage & media category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "duo-security",
    "name": "Duo Security",
    "category": "auth",
    "website": "https://duo.com",
    "docs": "https://duo.com/docs/adminapi",
    "keyUrl": "https://duo.com",
    "pricing": "Freemium",
    "freeTier": "10 users free",
    "pricingNotes": "Freemium pricing; quoted limit: 10 users free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Two-factor authentication and device trust APIs",
    "bestFor": "Teams already on Cisco or shopping the authentication category; there is a free tier (10 users free) to try it on.",
    "sdk": [
      "Python",
      "Java",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "dynatrace",
    "name": "Dynatrace",
    "category": "observability",
    "website": "https://dynatrace.com",
    "docs": "https://docs.dynatrace.com/",
    "keyUrl": "https://dynatrace.com",
    "pricing": "Subscription",
    "freeTier": "15-day free trial",
    "pricingNotes": "Paid pricing; quoted limit: 15-day free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "AI-powered observability and application security APIs",
    "bestFor": "Teams already on Dynatrace or shopping the analytics & monitoring category; there is a free tier (15-day free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "e2b",
    "name": "E2B",
    "category": "ai",
    "website": "https://e2b.dev",
    "docs": "https://e2b.dev/docs",
    "keyUrl": "https://e2b.dev",
    "pricing": "Freemium",
    "freeTier": "$100 free credit",
    "pricingNotes": "Freemium pricing; quoted limit: $100 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Secure cloud sandboxes for running AI-generated code",
    "bestFor": "Teams already on E2B or shopping the ai & machine learning category; there is a free tier ($100 free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ebanx",
    "name": "EBANX",
    "category": "payments",
    "website": "https://ebanx.com",
    "docs": "https://developers.ebanx.com/",
    "keyUrl": "https://ebanx.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Latin American cross-border payment processing",
    "bestFor": "Teams already on EBANX or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "eden-ai",
    "name": "Eden AI",
    "category": "ai",
    "website": "https://edenai.co",
    "docs": "https://docs.edenai.co/",
    "keyUrl": "https://edenai.co",
    "pricing": "Freemium",
    "freeTier": "Free credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Unified API aggregating many AI providers",
    "bestFor": "Teams already on Eden AI or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "egnyte",
    "name": "Egnyte",
    "category": "storage",
    "website": "https://egnyte.com",
    "docs": "https://developers.egnyte.com/",
    "keyUrl": "https://egnyte.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Enterprise content governance and file API",
    "bestFor": "Teams already on Egnyte or shopping the storage & media category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "elastic-email",
    "name": "Elastic Email",
    "category": "messaging",
    "website": "https://elasticemail.com",
    "docs": "https://elasticemail.com/developers",
    "keyUrl": "https://elasticemail.com",
    "pricing": "Freemium",
    "freeTier": "100 emails/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 emails/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Low-cost email delivery and campaign API",
    "bestFor": "Teams already on Elastic Email or shopping the email & messaging category; there is a free tier (100 emails/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "elastic-observability",
    "name": "Elastic Observability",
    "category": "observability",
    "website": "https://elastic.co",
    "docs": "https://www.elastic.co/docs/solutions/observability",
    "keyUrl": "https://elastic.co",
    "pricing": "Freemium",
    "freeTier": "14-day trial",
    "pricingNotes": "Freemium pricing; quoted limit: 14-day trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Logs, metrics, and APM built on Elasticsearch",
    "bestFor": "Teams already on Elastic or shopping the analytics & monitoring category; there is a free tier (14-day trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "error_monitoring"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "elasticsearch",
    "name": "Elasticsearch",
    "category": "search",
    "website": "https://elastic.co",
    "docs": "https://www.elastic.co/docs",
    "keyUrl": "https://elastic.co",
    "pricing": "Freemium",
    "freeTier": "14-day cloud trial",
    "pricingNotes": "Freemium pricing; quoted limit: 14-day cloud trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 92,
    "docsScore": 91,
    "community": 87,
    "reliability": 90,
    "scalability": 88,
    "description": "Distributed search and analytics engine REST API",
    "bestFor": "Teams already on Elastic or shopping the search & vector category; there is a free tier (14-day cloud trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "search",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "emailable",
    "name": "Emailable",
    "category": "messaging",
    "website": "https://emailable.com",
    "docs": "https://docs.emailable.com/",
    "keyUrl": "https://emailable.com",
    "pricing": "Freemium",
    "freeTier": "250 credits free",
    "pricingNotes": "Freemium pricing; quoted limit: 250 credits free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Bulk and real-time email verification API",
    "bestFor": "Teams already on Emailable or shopping the email & messaging category; there is a free tier (250 credits free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "enablex",
    "name": "EnableX",
    "category": "media",
    "website": "https://enablex.io",
    "docs": "https://docs.enablex.io/",
    "keyUrl": "https://enablex.io",
    "pricing": "Freemium",
    "freeTier": "Free trial minutes",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial minutes. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Video, voice, SMS, and WhatsApp communication APIs",
    "bestFor": "Teams already on VCloudX or shopping the voice & video category; there is a free tier (Free trial minutes) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "sms",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "eppo",
    "name": "Eppo",
    "category": "observability",
    "website": "https://geteppo.com",
    "docs": "https://docs.geteppo.com/",
    "keyUrl": "https://geteppo.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Warehouse-native experimentation and feature flags",
    "bestFor": "Teams already on Datadog or shopping the analytics & monitoring category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "feature_flags",
      "ab_testing"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "epsilla",
    "name": "Epsilla",
    "category": "search",
    "website": "https://epsilla.com",
    "docs": "https://docs.epsilla.com/",
    "keyUrl": "https://epsilla.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 20,
    "docsScore": 26,
    "community": 19,
    "reliability": 29,
    "scalability": 30,
    "description": "High-performance vector database and RAG platform",
    "bestFor": "Teams already on Epsilla or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "estuary-flow",
    "name": "Estuary Flow",
    "category": "observability",
    "website": "https://estuary.dev",
    "docs": "https://docs.estuary.dev/",
    "keyUrl": "https://estuary.dev",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Real-time CDC and streaming data integration API",
    "bestFor": "Teams already on Estuary or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "realtime",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "exa",
    "name": "Exa",
    "category": "search",
    "website": "https://exa.ai",
    "docs": "https://docs.exa.ai/",
    "keyUrl": "https://exa.ai",
    "pricing": "Freemium",
    "freeTier": "Free credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Neural web search and content retrieval built for AI",
    "bestFor": "Teams already on Exa or shopping the search & vector category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "expo-push",
    "name": "Expo Push",
    "category": "messaging",
    "website": "https://expo.dev",
    "docs": "https://expo.dev/push-notifications",
    "keyUrl": "https://expo.dev",
    "pricing": "Free",
    "freeTier": "Free unlimited",
    "pricingNotes": "Free pricing; quoted limit: Free unlimited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Push notifications for React Native apps",
    "bestFor": "Teams already on Expo or shopping the email & messaging category; there is a free tier (Free unlimited) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "push_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "facebook-messenger-platform",
    "name": "Facebook Messenger Platform",
    "category": "messaging",
    "website": "https://meta.com",
    "docs": "https://developers.facebook.com/docs/messenger-platform",
    "keyUrl": "https://meta.com",
    "pricing": "Free",
    "freeTier": "Rate limited per page",
    "pricingNotes": "Free pricing; quoted limit: Rate limited per page. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Send and receive Messenger conversations for Pages",
    "bestFor": "Teams already on Meta or shopping the email & messaging category; there is a free tier (Rate limited per page) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fal-ai",
    "name": "Fal.ai",
    "category": "ai",
    "website": "https://fal.ai",
    "docs": "https://fal.ai/docs",
    "keyUrl": "https://fal.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Fast generative media inference for image and video models",
    "bestFor": "Teams already on fal or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Swift",
      "Kotlin",
      "Dart"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fastly",
    "name": "Fastly",
    "category": "storage",
    "website": "https://fastly.com",
    "docs": "https://developers.fastly.com/",
    "keyUrl": "https://fastly.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Edge CDN, compute, and real-time purging API",
    "bestFor": "Teams already on Fastly or shopping the storage & media category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "cdn",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fastspring",
    "name": "FastSpring",
    "category": "payments",
    "website": "https://fastspring.com",
    "docs": "https://developers.fastspring.com/",
    "keyUrl": "https://fastspring.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 47,
    "docsScore": 50,
    "community": 45,
    "reliability": 52,
    "scalability": 52,
    "description": "Merchant of record ecommerce for software companies",
    "bestFor": "Teams already on FastSpring or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fathom-analytics",
    "name": "Fathom Analytics",
    "category": "observability",
    "website": "https://usefathom.com",
    "docs": "https://usefathom.com/api",
    "keyUrl": "https://usefathom.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Simple privacy-first website analytics API",
    "bestFor": "Teams already on Fathom or shopping the analytics & monitoring category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "filebase",
    "name": "Filebase",
    "category": "storage",
    "website": "https://filebase.com",
    "docs": "https://docs.filebase.com/",
    "keyUrl": "https://filebase.com",
    "pricing": "Freemium",
    "freeTier": "5GB free",
    "pricingNotes": "Freemium pricing; quoted limit: 5GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "S3-compatible gateway to IPFS, Arweave, and Sia",
    "bestFor": "Teams already on Filebase or shopping the storage & media category; there is a free tier (5GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "filestack",
    "name": "Filestack",
    "category": "storage",
    "website": "https://filestack.com",
    "docs": "https://filestack.com/docs",
    "keyUrl": "https://filestack.com",
    "pricing": "Freemium",
    "freeTier": "Free dev plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "File upload, transformation, and intelligence APIs",
    "bestFor": "Teams already on Filestack or shopping the storage & media category; there is a free tier (Free dev plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "file_upload"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "finicity",
    "name": "Finicity",
    "category": "payments",
    "website": "https://finicity.com",
    "docs": "https://developers.finicity.com/",
    "keyUrl": "https://finicity.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Partner only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Open banking data for lending and payments",
    "bestFor": "Teams already on Mastercard or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "firebase-realtime-database",
    "name": "Firebase Realtime Database",
    "category": "backend",
    "website": "https://firebase.google.com",
    "docs": "https://firebase.google.com/docs/database",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "1GB storage free",
    "pricingNotes": "Freemium pricing; quoted limit: 1GB storage free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 84,
    "docsScore": 84,
    "community": 80,
    "reliability": 83,
    "scalability": 81,
    "description": "Realtime JSON database with offline sync",
    "bestFor": "Teams already on Google or shopping the database & backend category; there is a free tier (1GB storage free) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      "Swift",
      "Kotlin",
      "Dart",
      "Python"
    ],
    "install": null,
    "caps": [
      "database",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fireblocks",
    "name": "Fireblocks",
    "category": "payments",
    "website": "https://fireblocks.com",
    "docs": "https://developers.fireblocks.com/",
    "keyUrl": "https://fireblocks.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Institutional digital asset custody and transfer API",
    "bestFor": "Teams already on Fireblocks or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "firebolt",
    "name": "Firebolt",
    "category": "backend",
    "website": "https://firebolt.io",
    "docs": "https://docs.firebolt.io/",
    "keyUrl": "https://firebolt.io",
    "pricing": "Freemium",
    "freeTier": "$200 free credit",
    "pricingNotes": "Freemium pricing; quoted limit: $200 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Cloud data warehouse optimized for low-latency analytics",
    "bestFor": "Teams already on Firebolt or shopping the database & backend category; there is a free tier ($200 free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "database",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fireflies-ai",
    "name": "Fireflies.ai",
    "category": "media",
    "website": "https://fireflies.ai",
    "docs": "https://docs.fireflies.ai/",
    "keyUrl": "https://fireflies.ai",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Meeting transcription, search, and summary API",
    "bestFor": "Teams already on Fireflies or shopping the voice & video category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fireworks-ai",
    "name": "Fireworks AI",
    "category": "ai",
    "website": "https://fireworks.ai",
    "docs": "https://docs.fireworks.ai/",
    "keyUrl": "https://fireworks.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Low-latency serving and tuning for open models",
    "bestFor": "Teams already on Fireworks AI or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "five9",
    "name": "Five9",
    "category": "media",
    "website": "https://five9.com",
    "docs": "https://developers.five9.com/",
    "keyUrl": "https://five9.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Cloud contact center with REST and SOAP APIs",
    "bestFor": "Teams already on Five9 or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fivetran",
    "name": "Fivetran",
    "category": "observability",
    "website": "https://fivetran.com",
    "docs": "https://docs.fivetran.com/",
    "keyUrl": "https://fivetran.com",
    "pricing": "Usage Based",
    "freeTier": "14-day free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: 14-day free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Automated ELT data pipelines with management API",
    "bestFor": "Teams already on Fivetran or shopping the analytics & monitoring category; there is a free tier (14-day free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "flagsmith",
    "name": "Flagsmith",
    "category": "observability",
    "website": "https://flagsmith.com",
    "docs": "https://docs.flagsmith.com/",
    "keyUrl": "https://flagsmith.com",
    "pricing": "Open Source",
    "freeTier": "50k requests/mo free",
    "pricingNotes": "Open Source pricing; quoted limit: 50k requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Open-source feature flag and remote config service",
    "bestFor": "Teams already on Flagsmith or shopping the analytics & monitoring category; there is a free tier (50k requests/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "feature_flags"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "flowroute",
    "name": "Flowroute",
    "category": "media",
    "website": "https://flowroute.com",
    "docs": "https://developers.flowroute.com/",
    "keyUrl": "https://flowroute.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per use. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "SIP trunking, DIDs, and messaging APIs",
    "bestFor": "Teams already on BCM One or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "PHP",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "flutterwave",
    "name": "Flutterwave",
    "category": "payments",
    "website": "https://flutterwave.com",
    "docs": "https://developers.flutterwave.com/",
    "keyUrl": "https://flutterwave.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 63,
    "docsScore": 65,
    "community": 60,
    "reliability": 66,
    "scalability": 64,
    "description": "Pan-African payments, cards, mobile money, and payouts",
    "bestFor": "Teams already on Flutterwave or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "freepik-api",
    "name": "Freepik API",
    "category": "ai",
    "website": "https://freepik.com",
    "docs": "https://docs.freepik.com/",
    "keyUrl": "https://freepik.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Stock, AI image, and video generation endpoints",
    "bestFor": "Teams already on Freepik or shopping the ai & machine learning category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "freshbooks",
    "name": "FreshBooks",
    "category": "payments",
    "website": "https://freshbooks.com",
    "docs": "https://developers.freshbooks.com/",
    "keyUrl": "https://freshbooks.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Invoicing, expenses, and time tracking API",
    "bestFor": "Teams already on FreshBooks or shopping the payments & billing category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "freshdesk",
    "name": "Freshdesk",
    "category": "messaging",
    "website": "https://freshworks.com",
    "docs": "https://developers.freshworks.com/",
    "keyUrl": "https://freshworks.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Ticketing, contacts, and knowledge base APIs",
    "bestFor": "Teams already on Freshworks or shopping the email & messaging category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java"
    ],
    "install": null,
    "caps": [
      "support_chat",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "front",
    "name": "Front",
    "category": "messaging",
    "website": "https://front.com",
    "docs": "https://developers.front.com/",
    "keyUrl": "https://front.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Shared inbox, conversations, and teammate APIs",
    "bestFor": "Teams already on Front or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "frontegg",
    "name": "Frontegg",
    "category": "auth",
    "website": "https://frontegg.com",
    "docs": "https://frontegg.com/docs",
    "keyUrl": "https://frontegg.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "User management and B2B multi-tenancy platform",
    "bestFor": "Teams already on Frontegg or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fullstory",
    "name": "FullStory",
    "category": "observability",
    "website": "https://fullstory.com",
    "docs": "https://developers.fullstory.com/",
    "keyUrl": "https://fullstory.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Digital experience analytics and session replay API",
    "bestFor": "Teams already on FullStory or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "fusionauth",
    "name": "FusionAuth",
    "category": "auth",
    "website": "https://fusionauth.io",
    "docs": "https://fusionauth.io/docs",
    "keyUrl": "https://fusionauth.io",
    "pricing": "Freemium",
    "freeTier": "Unlimited self-host",
    "pricingNotes": "Freemium pricing; quoted limit: Unlimited self-host. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Self-hostable CIAM with full REST API",
    "bestFor": "Teams already on FusionAuth or shopping the authentication category; there is a free tier (Unlimited self-host) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "genesys-cloud",
    "name": "Genesys Cloud",
    "category": "media",
    "website": "https://genesys.com",
    "docs": "https://developers.genesys.com/",
    "keyUrl": "https://genesys.com",
    "pricing": "Subscription",
    "freeTier": "Developer sandbox",
    "pricingNotes": "Paid pricing; quoted limit: Developer sandbox. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Contact center platform with extensive public API",
    "bestFor": "Teams already on Genesys or shopping the voice & video category; there is a free tier (Developer sandbox) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "getimg-ai",
    "name": "Getimg.ai",
    "category": "ai",
    "website": "https://getimg.ai",
    "docs": "https://docs.getimg.ai/",
    "keyUrl": "https://getimg.ai",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Image generation, editing, and upscaling API",
    "bestFor": "Teams already on getimg.ai or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ghost-content-api",
    "name": "Ghost Content API",
    "category": "messaging",
    "website": "https://ghost.org",
    "docs": "https://ghost.org/docs/content-api/",
    "keyUrl": "https://ghost.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Headless publishing content and admin APIs",
    "bestFor": "Teams already on Ghost or shopping the email & messaging category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Ruby",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gladia",
    "name": "Gladia",
    "category": "ai",
    "website": "https://gladia.io",
    "docs": "https://docs.gladia.io/",
    "keyUrl": "https://gladia.io",
    "pricing": "Freemium",
    "freeTier": "10 hrs/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10 hrs/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Real-time and async transcription with diarization",
    "bestFor": "Teams already on Gladia or shopping the ai & machine learning category; there is a free tier (10 hrs/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gocardless",
    "name": "GoCardless",
    "category": "payments",
    "website": "https://gocardless.com",
    "docs": "https://developers.gocardless.com/",
    "keyUrl": "https://gocardless.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Bank debit, open banking payments, and recurring collection",
    "bestFor": "Teams already on GoCardless or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments",
      "subscriptions"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gong",
    "name": "Gong",
    "category": "media",
    "website": "https://gong.io",
    "docs": "https://gong.app.gong.io/settings/api/documentation",
    "keyUrl": "https://gong.io",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Revenue intelligence and conversation analytics API",
    "bestFor": "Teams already on Gong or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-analytics-data-api",
    "name": "Google Analytics Data API",
    "category": "observability",
    "website": "https://google.com",
    "docs": "https://developers.google.com/analytics/devguides/reporting/data/v1",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "Quota per property",
    "pricingNotes": "Freemium pricing; quoted limit: Quota per property. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 92,
    "docsScore": 91,
    "community": 87,
    "reliability": 90,
    "scalability": 88,
    "description": "Query GA4 reports and realtime metrics programmatically",
    "bestFor": "Teams already on Google or shopping the analytics & monitoring category; there is a free tier (Quota per property) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "analytics",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-bigquery",
    "name": "Google BigQuery",
    "category": "backend",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/bigquery/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "1TB queries/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1TB queries/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 86,
    "docsScore": 85,
    "community": 82,
    "reliability": 85,
    "scalability": 83,
    "description": "Serverless petabyte-scale data warehouse",
    "bestFor": "Teams already on Google or shopping the database & backend category; there is a free tier (1TB queries/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "hosting",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-bigtable",
    "name": "Google Cloud Bigtable",
    "category": "backend",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/bigtable/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per node. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Wide-column NoSQL for large analytical workloads",
    "bestFor": "Teams already on Google or shopping the database & backend category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-pub-sub",
    "name": "Google Cloud Pub/Sub",
    "category": "backend",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/pubsub/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "10GB/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 10GB/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Global asynchronous messaging and event ingestion",
    "bestFor": "Teams already on Google or shopping the database & backend category; there is a free tier (10GB/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "realtime",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-run",
    "name": "Google Cloud Run",
    "category": "backend",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/run/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "2M requests/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 2M requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 78,
    "docsScore": 78,
    "community": 74,
    "reliability": 78,
    "scalability": 76,
    "description": "Serverless containers with automatic scaling",
    "bestFor": "Teams already on Google or shopping the database & backend category; there is a free tier (2M requests/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-spanner",
    "name": "Google Cloud Spanner",
    "category": "backend",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/spanner/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "90-day free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: 90-day free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Globally distributed strongly consistent relational DB",
    "bestFor": "Teams already on Google or shopping the database & backend category; there is a free tier (90-day free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-speech-to-text",
    "name": "Google Cloud Speech-to-Text",
    "category": "ai",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/speech-to-text/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "60 min/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 60 min/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Streaming and batch speech recognition",
    "bestFor": "Teams already on Google or shopping the ai & machine learning category; there is a free tier (60 min/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-storage",
    "name": "Google Cloud Storage",
    "category": "storage",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/storage/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "5GB free tier",
    "pricingNotes": "Usage-based pricing; quoted limit: 5GB free tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 92,
    "docsScore": 91,
    "community": 87,
    "reliability": 90,
    "scalability": 88,
    "description": "Unified object storage with multi-region buckets",
    "bestFor": "Teams already on Google or shopping the storage & media category; there is a free tier (5GB free tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-text-to-speech",
    "name": "Google Cloud Text-to-Speech",
    "category": "ai",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/text-to-speech/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "1M chars/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1M chars/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "WaveNet and neural voices for speech synthesis",
    "bestFor": "Teams already on Google or shopping the ai & machine learning category; there is a free tier (1M chars/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-cloud-vision",
    "name": "Google Cloud Vision",
    "category": "ai",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/vision/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "1k units/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k units/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Image labeling, OCR, face, and object detection",
    "bestFor": "Teams already on Google or shopping the ai & machine learning category; there is a free tier (1k units/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-custom-search-json-api",
    "name": "Google Custom Search JSON API",
    "category": "search",
    "website": "https://google.com",
    "docs": "https://developers.google.com/custom-search/v1/overview",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "100 queries/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 queries/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Programmable search engine results as JSON",
    "bestFor": "Teams already on Google or shopping the search & vector category; there is a free tier (100 queries/day free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "PHP",
      "Go"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-drive-api",
    "name": "Google Drive API",
    "category": "storage",
    "website": "https://google.com",
    "docs": "https://developers.google.com/drive",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "Quota per project",
    "pricingNotes": "Freemium pricing; quoted limit: Quota per project. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "File storage, sharing, and metadata management",
    "bestFor": "Teams already on Google or shopping the storage & media category; there is a free tier (Quota per project) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-gemini-api",
    "name": "Google Gemini API",
    "category": "ai",
    "website": "https://google.com",
    "docs": "https://ai.google.dev/gemini-api/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "Free tier in AI Studio",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier in AI Studio. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 96,
    "docsScore": 94,
    "community": 91,
    "reliability": 94,
    "scalability": 91,
    "description": "Gemini multimodal models via AI Studio and Vertex",
    "bestFor": "Teams already on Google or shopping the ai & machine learning category; there is a free tier (Free tier in AI Studio) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java",
      "Dart",
      "Swift"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-pagespeed-insights",
    "name": "Google PageSpeed Insights",
    "category": "observability",
    "website": "https://google.com",
    "docs": "https://developers.google.com/speed/docs/insights/v5/get-started",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Free",
    "freeTier": "25k queries/day free",
    "pricingNotes": "Free pricing; quoted limit: 25k queries/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Lighthouse performance and Core Web Vitals scoring",
    "bestFor": "Teams already on Google or shopping the analytics & monitoring category; there is a free tier (25k queries/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "PHP"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-recaptcha-enterprise",
    "name": "Google reCAPTCHA Enterprise",
    "category": "auth",
    "website": "https://google.com",
    "docs": "https://cloudgoogle.com/recaptcha",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "10k assessments/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k assessments/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "Bot and abuse detection with risk scoring",
    "bestFor": "Teams already on Google or shopping the authentication category; there is a free tier (10k assessments/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "moderation",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-vertex-ai",
    "name": "Google Vertex AI",
    "category": "ai",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/vertex-ai/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "$300 free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: $300 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Unified ML platform with training, tuning, and serving",
    "bestFor": "Teams already on Google or shopping the ai & machine learning category; there is a free tier ($300 free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "google-vertex-ai-search",
    "name": "Google Vertex AI Search",
    "category": "search",
    "website": "https://cloud.google.com",
    "docs": "https://cloud.google.com/generative-ai-app-builder/docs",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Enterprise search and RAG grounding on Google Cloud",
    "bestFor": "Teams already on Google or shopping the search & vector category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gorgias",
    "name": "Gorgias",
    "category": "messaging",
    "website": "https://gorgias.com",
    "docs": "https://developers.gorgias.com/",
    "keyUrl": "https://gorgias.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Paid plans only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Ecommerce helpdesk and ticket automation API",
    "bestFor": "Teams already on Gorgias or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "support_chat",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "grafana-cloud",
    "name": "Grafana Cloud",
    "category": "observability",
    "website": "https://grafana.com",
    "docs": "https://grafana.com/docs",
    "keyUrl": "https://grafana.com",
    "pricing": "Freemium",
    "freeTier": "Generous free tier",
    "pricingNotes": "Freemium pricing; quoted limit: Generous free tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Managed Grafana, Prometheus, Loki, and Tempo",
    "bestFor": "Teams already on Grafana Labs or shopping the analytics & monitoring category; there is a free tier (Generous free tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "grafana-oncall",
    "name": "Grafana OnCall",
    "category": "observability",
    "website": "https://grafana.com",
    "docs": "https://grafana.com/docs/oncall",
    "keyUrl": "https://grafana.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Open-source on-call and alert routing",
    "bestFor": "Teams already on Grafana Labs or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "maps_location",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "growthbook",
    "name": "GrowthBook",
    "category": "observability",
    "website": "https://growthbook.io",
    "docs": "https://growthbook.io/docs",
    "keyUrl": "https://growthbook.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Open-source feature flags and A/B testing platform",
    "bestFor": "Teams already on GrowthBook or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java",
      ".NET",
      "Kotlin",
      "Swift"
    ],
    "install": null,
    "caps": [
      "feature_flags",
      "ab_testing"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gumlet",
    "name": "Gumlet",
    "category": "storage",
    "website": "https://gumlet.com",
    "docs": "https://docs.gumlet.com/",
    "keyUrl": "https://gumlet.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 29,
    "docsScore": 34,
    "community": 28,
    "reliability": 37,
    "scalability": 37,
    "description": "Image and video optimization and streaming API",
    "bestFor": "Teams already on Gumlet or shopping the storage & media category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gumroad",
    "name": "Gumroad",
    "category": "payments",
    "website": "https://gumroad.com",
    "docs": "https://help.gumroad.com/article/280-gumroad-api",
    "keyUrl": "https://gumroad.com",
    "pricing": "Usage Based",
    "freeTier": "Free to start",
    "pricingNotes": "Usage-based pricing; quoted limit: Free to start. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 45,
    "docsScore": 49,
    "community": 43,
    "reliability": 50,
    "scalability": 50,
    "description": "Creator commerce sales, products, and subscribers API",
    "bestFor": "Teams already on Gumroad or shopping the payments & billing category; there is a free tier (Free to start) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "gupshup",
    "name": "Gupshup",
    "category": "messaging",
    "website": "https://gupshup.io",
    "docs": "https://docs.gupshup.io/",
    "keyUrl": "https://gupshup.io",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Conversational messaging for WhatsApp and RCS in India",
    "bestFor": "Teams already on Gupshup or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "h2o-ai",
    "name": "H2O.ai",
    "category": "ai",
    "website": "https://h2o.ai",
    "docs": "https://docs.h2o.ai/",
    "keyUrl": "https://h2o.ai",
    "pricing": "Freemium",
    "freeTier": "Open source free",
    "pricingNotes": "Freemium pricing; quoted limit: Open source free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "AutoML, Driverless AI, and model scoring APIs",
    "bestFor": "Teams already on H2O.ai or shopping the ai & machine learning category; there is a free tier (Open source free) to try it on.",
    "sdk": [
      "Python",
      "Java",
      "R"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hanko",
    "name": "Hanko",
    "category": "auth",
    "website": "https://hanko.io",
    "docs": "https://hanko.io/docs",
    "keyUrl": "https://hanko.io",
    "pricing": "Freemium",
    "freeTier": "10k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Passkey-first authentication and passkey API",
    "bestFor": "Teams already on Hanko or shopping the authentication category; there is a free tier (10k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hasura",
    "name": "Hasura",
    "category": "backend",
    "website": "https://hasura.io",
    "docs": "https://hasura.io/docs",
    "keyUrl": "https://hasura.io",
    "pricing": "Freemium",
    "freeTier": "Free cloud tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free cloud tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Instant GraphQL and REST APIs over your databases",
    "bestFor": "Teams already on Hasura or shopping the database & backend category; there is a free tier (Free cloud tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hatchet",
    "name": "Hatchet",
    "category": "backend",
    "website": "https://hatchet.run",
    "docs": "https://docs.hatchet.run/",
    "keyUrl": "https://hatchet.run",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Distributed task queue and workflow orchestration",
    "bestFor": "Teams already on Hatchet or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "have-i-been-pwned",
    "name": "Have I Been Pwned",
    "category": "auth",
    "website": "https://haveibeenpwned.com",
    "docs": "https://haveibeenpwned.com/API/v3",
    "keyUrl": "https://haveibeenpwned.com",
    "pricing": "Freemium",
    "freeTier": "Pwned Passwords free",
    "pricingNotes": "Freemium pricing; quoted limit: Pwned Passwords free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Breached credential and password exposure lookups",
    "bestFor": "Teams already on Troy Hunt or shopping the authentication category; there is a free tier (Pwned Passwords free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hcaptcha",
    "name": "hCaptcha",
    "category": "auth",
    "website": "https://hcaptcha.com",
    "docs": "https://hcaptcha.com/docs",
    "keyUrl": "https://hcaptcha.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 61,
    "docsScore": 63,
    "community": 58,
    "reliability": 64,
    "scalability": 63,
    "description": "Privacy-focused CAPTCHA and bot mitigation",
    "bestFor": "Teams already on Intuition Machines or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "healthchecks-io",
    "name": "Healthchecks.io",
    "category": "observability",
    "website": "https://healthchecks.io",
    "docs": "https://healthchecks.io/docs/api/",
    "keyUrl": "https://healthchecks.io",
    "pricing": "Freemium",
    "freeTier": "20 checks free",
    "pricingNotes": "Freemium pricing; quoted limit: 20 checks free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Open-source cron job and scheduled task monitoring",
    "bestFor": "Teams already on Healthchecks or shopping the analytics & monitoring category; there is a free tier (20 checks free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "PHP"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "heap",
    "name": "Heap",
    "category": "observability",
    "website": "https://heap.io",
    "docs": "https://developers.heap.io/",
    "keyUrl": "https://heap.io",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Autocapture product analytics and data export API",
    "bestFor": "Teams already on Contentsquare or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hedra",
    "name": "Hedra",
    "category": "ai",
    "website": "https://hedra.com",
    "docs": "https://docs.hedra.com/",
    "keyUrl": "https://hedra.com",
    "pricing": "Usage Based",
    "freeTier": "Free credits",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Character video generation with lip-sync",
    "bestFor": "Teams already on Hedra or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "helicone",
    "name": "Helicone",
    "category": "ai",
    "website": "https://helicone.ai",
    "docs": "https://docs.helicone.ai/",
    "keyUrl": "https://helicone.ai",
    "pricing": "Freemium",
    "freeTier": "10k logs/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k logs/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "LLM observability, caching, and gateway proxy",
    "bestFor": "Teams already on Helicone or shopping the ai & machine learning category; there is a free tier (10k logs/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "caching"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "help-scout",
    "name": "Help Scout",
    "category": "messaging",
    "website": "https://helpscout.com",
    "docs": "https://developers.helpscout.com/",
    "keyUrl": "https://helpscout.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Shared inbox, docs, and customer conversation APIs",
    "bestFor": "Teams already on Help Scout or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hex",
    "name": "Hex",
    "category": "observability",
    "website": "https://hex.tech",
    "docs": "https://docs.hex.tech/",
    "keyUrl": "https://hex.tech",
    "pricing": "Freemium",
    "freeTier": "Free community tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free community tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Collaborative data notebooks and app API",
    "bestFor": "Teams already on Hex or shopping the analytics & monitoring category; there is a free tier (Free community tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "heygen",
    "name": "HeyGen",
    "category": "ai",
    "website": "https://heygen.com",
    "docs": "https://docs.heygen.com/",
    "keyUrl": "https://heygen.com",
    "pricing": "Usage Based",
    "freeTier": "Free credits",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "AI avatar, translation, and streaming avatar APIs",
    "bestFor": "Teams already on HeyGen or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "translation",
      "video_streaming",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "highlight-io",
    "name": "Highlight.io",
    "category": "observability",
    "website": "https://highlight.io",
    "docs": "https://highlight.io/docs",
    "keyUrl": "https://highlight.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Open-source session replay, logging, and tracing",
    "bestFor": "Teams already on LaunchDarkly or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby",
      "Java"
    ],
    "install": null,
    "caps": [
      "logging"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "highnote",
    "name": "Highnote",
    "category": "payments",
    "website": "https://highnote.com",
    "docs": "https://docs.highnote.com/",
    "keyUrl": "https://highnote.com",
    "pricing": "Subscription",
    "freeTier": "Test mode free",
    "pricingNotes": "Paid pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Card issuing and acquiring platform API",
    "bestFor": "Teams already on Highnote or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hightouch",
    "name": "Hightouch",
    "category": "observability",
    "website": "https://hightouch.com",
    "docs": "https://docs.hightouch.com/",
    "keyUrl": "https://hightouch.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Reverse ETL syncing warehouse data to business tools",
    "bestFor": "Teams already on Hightouch or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hive-ai",
    "name": "Hive AI",
    "category": "ai",
    "website": "https://thehive.ai",
    "docs": "https://docs.thehive.ai/",
    "keyUrl": "https://thehive.ai",
    "pricing": "Subscription",
    "freeTier": "Free credits",
    "pricingNotes": "Paid pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Content moderation, detection, and enrichment models",
    "bestFor": "Teams already on Hive or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "moderation",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "honeybadger",
    "name": "Honeybadger",
    "category": "observability",
    "website": "https://honeybadger.io",
    "docs": "https://docs.honeybadger.io/",
    "keyUrl": "https://honeybadger.io",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Exception, uptime, and cron monitoring API",
    "bestFor": "Teams already on Honeybadger or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Ruby",
      "Python",
      "JavaScript",
      "PHP",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "error_monitoring",
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "honeycomb",
    "name": "Honeycomb",
    "category": "observability",
    "website": "https://honeycomb.io",
    "docs": "https://docs.honeycomb.io/",
    "keyUrl": "https://honeycomb.io",
    "pricing": "Freemium",
    "freeTier": "20M events/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 20M events/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Observability for distributed systems with event queries",
    "bestFor": "Teams already on Honeycomb or shopping the analytics & monitoring category; there is a free tier (20M events/mo free) to try it on.",
    "sdk": [
      "Go",
      "Python",
      "JavaScript",
      "Java",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hookdeck",
    "name": "Hookdeck",
    "category": "backend",
    "website": "https://hookdeck.com",
    "docs": "https://docs.hookdeck.com/",
    "keyUrl": "https://hookdeck.com",
    "pricing": "Freemium",
    "freeTier": "Free developer tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free developer tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Event gateway for reliable webhook ingestion and delivery",
    "bestFor": "Teams already on Hookdeck or shopping the database & backend category; there is a free tier (Free developer tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hotjar",
    "name": "Hotjar",
    "category": "observability",
    "website": "https://hotjar.com",
    "docs": "https://help.hotjar.com/hc/en-us/articles/4405109971095",
    "keyUrl": "https://hotjar.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Heatmaps, recordings, and feedback with API access",
    "bestFor": "Teams already on Contentsquare or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hugging-face-inference",
    "name": "Hugging Face Inference",
    "category": "ai",
    "website": "https://huggingface.co",
    "docs": "https://huggingface.co/docs/api-inference",
    "keyUrl": "https://huggingface.co/settings/tokens",
    "pricing": "Freemium",
    "freeTier": "Free credits monthly",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits monthly. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 84,
    "docsScore": 84,
    "community": 80,
    "reliability": 83,
    "scalability": 81,
    "description": "Serverless and dedicated inference for hub models",
    "bestFor": "Teams already on Hugging Face or shopping the ai & machine learning category; there is a free tier (Free credits monthly) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Rust"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "humanloop",
    "name": "Humanloop",
    "category": "ai",
    "website": "https://humanloop.com",
    "docs": "https://docs.humanloop.com/",
    "keyUrl": "https://humanloop.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Prompt management, evals, and LLM observability",
    "bestFor": "Teams already on Humanloop or shopping the ai & machine learning category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hunter",
    "name": "Hunter",
    "category": "messaging",
    "website": "https://hunter.io",
    "docs": "https://hunter.io/api-documentation",
    "keyUrl": "https://hunter.io",
    "pricing": "Freemium",
    "freeTier": "25 searches/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 25 searches/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Email finder, verifier, and domain search API",
    "bestFor": "Teams already on Hunter or shopping the email & messaging category; there is a free tier (25 searches/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "hygraph",
    "name": "Hygraph",
    "category": "backend",
    "website": "https://hygraph.com",
    "docs": "https://docs.hygraph.com/",
    "keyUrl": "https://hygraph.com",
    "pricing": "Freemium",
    "freeTier": "Free hobby tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free hobby tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "GraphQL-native federated content management",
    "bestFor": "Teams already on Hygraph or shopping the database & backend category; there is a free tier (Free hobby tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ibm-watsonx-ai",
    "name": "IBM watsonx.ai",
    "category": "ai",
    "website": "https://ibm.com",
    "docs": "https://cloud.ibm.com/apidocs/watsonx-ai",
    "keyUrl": "https://ibm.com",
    "pricing": "Freemium",
    "freeTier": "Free trial plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Enterprise foundation model platform and Granite models",
    "bestFor": "Teams already on IBM or shopping the ai & machine learning category; there is a free tier (Free trial plan) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "id-me",
    "name": "ID.me",
    "category": "auth",
    "website": "https://id.me",
    "docs": "https://developers.id.me/",
    "keyUrl": "https://id.me",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Partner only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 45,
    "docsScore": 49,
    "community": 43,
    "reliability": 50,
    "scalability": 50,
    "description": "Identity verification and group affiliation proofs",
    "bestFor": "Teams already on ID.me or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "idenfy",
    "name": "iDenfy",
    "category": "auth",
    "website": "https://idenfy.com",
    "docs": "https://developers.idenfy.com/",
    "keyUrl": "https://idenfy.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 41,
    "docsScore": 45,
    "community": 39,
    "reliability": 47,
    "scalability": 47,
    "description": "ID verification, AML, and business verification",
    "bestFor": "Teams already on iDenfy or shopping the authentication category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ideogram",
    "name": "Ideogram",
    "category": "ai",
    "website": "https://ideogram.ai",
    "docs": "https://developer.ideogram.ai/",
    "keyUrl": "https://ideogram.ai",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per image. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Text-rendering-focused image generation API",
    "bestFor": "Teams already on Ideogram or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "imagekit",
    "name": "ImageKit",
    "category": "storage",
    "website": "https://imagekit.io",
    "docs": "https://docs.imagekit.io/",
    "keyUrl": "https://imagekit.io",
    "pricing": "Freemium",
    "freeTier": "20GB bandwidth free",
    "pricingNotes": "Freemium pricing; quoted limit: 20GB bandwidth free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Image and video optimization, transformation, and DAM",
    "bestFor": "Teams already on ImageKit or shopping the storage & media category; there is a free tier (20GB bandwidth free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET",
      "Dart"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "imgix",
    "name": "imgix",
    "category": "storage",
    "website": "https://imgix.com",
    "docs": "https://docs.imgix.com/",
    "keyUrl": "https://imgix.com",
    "pricing": "Freemium",
    "freeTier": "1k origin images free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k origin images free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Real-time image processing and rendering CDN",
    "bestFor": "Teams already on imgix or shopping the storage & media category; there is a free tier (1k origin images free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Swift"
    ],
    "install": null,
    "caps": [
      "cdn",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "improvmx",
    "name": "ImprovMX",
    "category": "messaging",
    "website": "https://improvmx.com",
    "docs": "https://developers.improvmx.com/",
    "keyUrl": "https://improvmx.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Email forwarding and alias management API",
    "bestFor": "Teams already on ImprovMX or shopping the email & messaging category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "incident-io",
    "name": "Incident.io",
    "category": "observability",
    "website": "https://incident.io",
    "docs": "https://incident.io/docs",
    "keyUrl": "https://incident.io",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Incident management, on-call, and status page APIs",
    "bestFor": "Teams already on incident.io or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "incode",
    "name": "Incode",
    "category": "auth",
    "website": "https://incode.com",
    "docs": "https://docs.incode.com/",
    "keyUrl": "https://incode.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Biometric identity verification and liveness detection",
    "bestFor": "Teams already on Incode or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "increase",
    "name": "Increase",
    "category": "payments",
    "website": "https://increase.com",
    "docs": "https://docs.increase.com/",
    "keyUrl": "https://increase.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Direct banking primitives: ACH, wires, and accounts",
    "bestFor": "Teams already on Increase or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java",
      "Kotlin",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "influxdb-cloud",
    "name": "InfluxDB Cloud",
    "category": "backend",
    "website": "https://influxdata.com",
    "docs": "https://docs.influxdata.com/",
    "keyUrl": "https://influxdata.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Purpose-built time-series database and query API",
    "bestFor": "Teams already on InfluxData or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "infobip",
    "name": "Infobip",
    "category": "messaging",
    "website": "https://infobip.com",
    "docs": "https://docs.infobip.com/",
    "keyUrl": "https://infobip.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Omnichannel messaging across SMS, WhatsApp, and RCS",
    "bestFor": "Teams already on Infobip or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "infobip-voice",
    "name": "Infobip Voice",
    "category": "media",
    "website": "https://infobip.com",
    "docs": "https://docs.infobip.com/",
    "keyUrl": "https://infobip.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Cloud voice, IVR, and click-to-call APIs",
    "bestFor": "Teams already on Infobip or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "instagram-messaging",
    "name": "Instagram Messaging",
    "category": "messaging",
    "website": "https://meta.com",
    "docs": "https://developers.facebook.com/docs/messenger-platform/instagram",
    "keyUrl": "https://meta.com",
    "pricing": "Free",
    "freeTier": "Rate limited per account",
    "pricingNotes": "Free pricing; quoted limit: Rate limited per account. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Direct message automation for Instagram professional accounts",
    "bestFor": "Teams already on Meta or shopping the email & messaging category; there is a free tier (Rate limited per account) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "instatus",
    "name": "Instatus",
    "category": "observability",
    "website": "https://instatus.com",
    "docs": "https://docs.instatus.com/",
    "keyUrl": "https://instatus.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Fast status pages with incident management API",
    "bestFor": "Teams already on Instatus or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "intercom",
    "name": "Intercom",
    "category": "messaging",
    "website": "https://intercom.com",
    "docs": "https://developers.intercom.com/",
    "keyUrl": "https://intercom.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Customer messaging, help desk, and AI agent APIs",
    "bestFor": "Teams already on Intercom or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "llm",
      "support_chat",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ipqualityscore",
    "name": "IPQualityScore",
    "category": "auth",
    "website": "https://ipqualityscore.com",
    "docs": "https://ipqualityscore.com/documentation",
    "keyUrl": "https://ipqualityscore.com",
    "pricing": "Freemium",
    "freeTier": "5k lookups/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k lookups/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Fraud, proxy, and email risk scoring APIs",
    "bestFor": "Teams already on IPQualityScore or shopping the authentication category; there is a free tier (5k lookups/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "iterable",
    "name": "Iterable",
    "category": "messaging",
    "website": "https://iterable.com",
    "docs": "https://api.iterable.com/api/docs",
    "keyUrl": "https://iterable.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Cross-channel marketing orchestration API",
    "bestFor": "Teams already on Iterable or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jina-ai",
    "name": "Jina AI",
    "category": "ai",
    "website": "https://jina.ai",
    "docs": "https://jina.ai/api-dashboard/",
    "keyUrl": "https://jina.ai",
    "pricing": "Freemium",
    "freeTier": "Free tokens on signup",
    "pricingNotes": "Freemium pricing; quoted limit: Free tokens on signup. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Embeddings, reranker, reader, and classifier APIs",
    "bestFor": "Teams already on Jina AI or shopping the ai & machine learning category; there is a free tier (Free tokens on signup) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jina-reader",
    "name": "Jina Reader",
    "category": "search",
    "website": "https://jina.ai",
    "docs": "https://jina.ai/reader",
    "keyUrl": "https://jina.ai",
    "pricing": "Freemium",
    "freeTier": "Free without key",
    "pricingNotes": "Freemium pricing; quoted limit: Free without key. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Convert any URL into clean LLM-readable text",
    "bestFor": "Teams already on Jina AI or shopping the search & vector category; there is a free tier (Free without key) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jitsi-as-a-service",
    "name": "Jitsi as a Service",
    "category": "media",
    "website": "https://8x8.com",
    "docs": "https://developer.8x8.com/jaas",
    "keyUrl": "https://8x8.com",
    "pricing": "Freemium",
    "freeTier": "25k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 25k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Open-source video conferencing with hosted API",
    "bestFor": "Teams already on 8x8 or shopping the voice & video category; there is a free tier (25k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jitsu",
    "name": "Jitsu",
    "category": "observability",
    "website": "https://jitsu.com",
    "docs": "https://jitsu.com/docs",
    "keyUrl": "https://jitsu.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Open-source real-time event data collection pipeline",
    "bestFor": "Teams already on Jitsu or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "realtime",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jsdelivr",
    "name": "jsDelivr",
    "category": "storage",
    "website": "https://jsdelivr.com",
    "docs": "https://www.jsdelivr.com/docs/data.jsdelivr.com",
    "keyUrl": null,
    "pricing": "Free",
    "freeTier": "Free unlimited",
    "pricingNotes": "Free pricing; quoted limit: Free unlimited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Free open-source CDN for npm, GitHub, and WordPress",
    "bestFor": "Teams already on jsDelivr or shopping the storage & media category; there is a free tier (Free unlimited) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "cdn"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "none",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jumio",
    "name": "Jumio",
    "category": "auth",
    "website": "https://jumio.com",
    "docs": "https://developers.jumio.com/",
    "keyUrl": "https://jumio.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 63,
    "docsScore": 65,
    "community": 60,
    "reliability": 66,
    "scalability": 64,
    "description": "ID verification, liveness, and AML screening APIs",
    "bestFor": "Teams already on Jumio or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jumpcloud",
    "name": "JumpCloud",
    "category": "auth",
    "website": "https://jumpcloud.com",
    "docs": "https://developers.jumpcloud.com/",
    "keyUrl": "https://jumpcloud.com",
    "pricing": "Freemium",
    "freeTier": "10 users free",
    "pricingNotes": "Freemium pricing; quoted limit: 10 users free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 59,
    "docsScore": 61,
    "community": 56,
    "reliability": 62,
    "scalability": 61,
    "description": "Directory-as-a-service with device and identity APIs",
    "bestFor": "Teams already on JumpCloud or shopping the authentication category; there is a free tier (10 users free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "june",
    "name": "June",
    "category": "observability",
    "website": "https://june.so",
    "docs": "https://docs.june.so/",
    "keyUrl": "https://june.so",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "B2B SaaS product analytics built on Segment data",
    "bestFor": "Teams already on June or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "juspay",
    "name": "Juspay",
    "category": "payments",
    "website": "https://juspay.in",
    "docs": "https://docs.juspay.in/",
    "keyUrl": "https://juspay.in",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Payment orchestration and checkout for enterprises",
    "bestFor": "Teams already on Juspay or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "jw-player",
    "name": "JW Player",
    "category": "storage",
    "website": "https://jwplayer.com",
    "docs": "https://developers.jwplayer.com/",
    "keyUrl": "https://jwplayer.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Video hosting, player, and delivery platform APIs",
    "bestFor": "Teams already on JWP or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "hosting",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kagi-search-api",
    "name": "Kagi Search API",
    "category": "search",
    "website": "https://kagi.com",
    "docs": "https://help.kagi.com/kagi/api/overview.html",
    "keyUrl": "https://kagi.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per search. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Ad-free search, summarizer, and FastGPT endpoints",
    "bestFor": "Teams already on Kagi or shopping the search & vector category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kaleyra",
    "name": "Kaleyra",
    "category": "messaging",
    "website": "https://kaleyra.com",
    "docs": "https://developers.kaleyra.com/",
    "keyUrl": "https://kaleyra.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Enterprise CPaaS messaging and voice APIs",
    "bestFor": "Teams already on Tata Communications or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kaltura",
    "name": "Kaltura",
    "category": "media",
    "website": "https://kaltura.com",
    "docs": "https://developers.kaltura.com/",
    "keyUrl": "https://kaltura.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Enterprise video platform with extensive REST API",
    "bestFor": "Teams already on Kaltura or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "keycdn",
    "name": "KeyCDN",
    "category": "storage",
    "website": "https://keycdn.com",
    "docs": "https://www.keycdn.com/api",
    "keyUrl": "https://keycdn.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Content delivery network zones and purge API",
    "bestFor": "Teams already on KeyCDN or shopping the storage & media category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "cdn"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "keycloak",
    "name": "Keycloak",
    "category": "auth",
    "website": "https://keycloak.org",
    "docs": "https://keycloak.org/documentation",
    "keyUrl": "https://keycloak.org",
    "pricing": "Open Source",
    "freeTier": "Self-hosted, no limit",
    "pricingNotes": "Open Source pricing; quoted limit: Self-hosted, no limit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Open-source IAM with OIDC, SAML, and admin REST API",
    "bestFor": "Teams already on Red Hat or shopping the authentication category; there is a free tier (Self-hosted, no limit) to try it on.",
    "sdk": [
      "Java",
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kickbox",
    "name": "Kickbox",
    "category": "messaging",
    "website": "https://kickbox.com",
    "docs": "https://docs.kickbox.com/",
    "keyUrl": "https://kickbox.com",
    "pricing": "Freemium",
    "freeTier": "100 verifications free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 verifications free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Email verification with real-time and batch modes",
    "bestFor": "Teams already on Kickbox or shopping the email & messaging category; there is a free tier (100 verifications free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kit",
    "name": "Kit",
    "category": "messaging",
    "website": "https://kit.com",
    "docs": "https://developers.kit.com/",
    "keyUrl": "https://kit.com",
    "pricing": "Freemium",
    "freeTier": "Free up to 10k subs",
    "pricingNotes": "Freemium pricing; quoted limit: Free up to 10k subs. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Creator email marketing API (formerly ConvertKit)",
    "bestFor": "Teams already on Kit or shopping the email & messaging category; there is a free tier (Free up to 10k subs) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "klarna",
    "name": "Klarna",
    "category": "payments",
    "website": "https://klarna.com",
    "docs": "https://developers.klarna.com/",
    "keyUrl": "https://klarna.com",
    "pricing": "Usage Based",
    "freeTier": "Playground free",
    "pricingNotes": "Usage-based pricing; quoted limit: Playground free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Buy now pay later, checkout, and financing APIs",
    "bestFor": "Teams already on Klarna or shopping the payments & billing category; there is a free tier (Playground free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "klaviyo",
    "name": "Klaviyo",
    "category": "messaging",
    "website": "https://klaviyo.com",
    "docs": "https://developers.klaviyo.com/",
    "keyUrl": "https://klaviyo.com",
    "pricing": "Freemium",
    "freeTier": "250 contacts free",
    "pricingNotes": "Freemium pricing; quoted limit: 250 contacts free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Ecommerce email and SMS marketing automation API",
    "bestFor": "Teams already on Klaviyo or shopping the email & messaging category; there is a free tier (250 contacts free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email",
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "klevu",
    "name": "Klevu",
    "category": "search",
    "website": "https://klevu.com",
    "docs": "https://docs.klevu.com/",
    "keyUrl": "https://klevu.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "AI ecommerce search and product discovery API",
    "bestFor": "Teams already on Klevu or shopping the search & vector category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kling-ai",
    "name": "Kling AI",
    "category": "ai",
    "website": "https://klingai.com",
    "docs": "https://app.klingai.com/global/dev/document-api",
    "keyUrl": "https://klingai.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Video generation and image-to-video API",
    "bestFor": "Teams already on Kuaishou or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "knock",
    "name": "Knock",
    "category": "messaging",
    "website": "https://knock.app",
    "docs": "https://docs.knock.app/",
    "keyUrl": "https://knock.app",
    "pricing": "Freemium",
    "freeTier": "10k notifications/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k notifications/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Notification infrastructure with workflows and preferences",
    "bestFor": "Teams already on Knock or shopping the email & messaging category; there is a free tier (10k notifications/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby",
      ".NET",
      "Java",
      "Elixir"
    ],
    "install": null,
    "caps": [
      "in_app_notifications",
      "background_jobs",
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "koyeb",
    "name": "Koyeb",
    "category": "backend",
    "website": "https://koyeb.com",
    "docs": "https://docs.koyeb.com/",
    "keyUrl": "https://koyeb.com",
    "pricing": "Freemium",
    "freeTier": "Free instance tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free instance tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Serverless platform for APIs and background workers",
    "bestFor": "Teams already on Koyeb or shopping the database & backend category; there is a free tier (Free instance tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "kraken-io",
    "name": "Kraken.io",
    "category": "storage",
    "website": "https://kraken.io",
    "docs": "https://kraken.io/docs",
    "keyUrl": "https://kraken.io",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Image optimization and compression API",
    "bestFor": "Teams already on Kraken or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "krisp-sdk",
    "name": "Krisp SDK",
    "category": "media",
    "website": "https://krisp.ai",
    "docs": "https://developers.krisp.ai/",
    "keyUrl": "https://krisp.ai",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Noise cancellation and voice clarity SDK",
    "bestFor": "Teams already on Krisp or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "sdklibrary",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "lago",
    "name": "Lago",
    "category": "payments",
    "website": "https://getlago.com",
    "docs": "https://getlago.com/docs",
    "keyUrl": "https://getlago.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 43,
    "docsScore": 47,
    "community": 41,
    "reliability": 49,
    "scalability": 48,
    "description": "Open-source usage-based metering and billing",
    "bestFor": "Teams already on Lago or shopping the payments & billing category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "Go",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "lambda-inference",
    "name": "Lambda Inference",
    "category": "ai",
    "website": "https://lambda.ai",
    "docs": "https://docs.lambda.ai/",
    "keyUrl": "https://lambda.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "GPU cloud and OpenAI-compatible inference API",
    "bestFor": "Teams already on Lambda or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "lancedb",
    "name": "LanceDB",
    "category": "search",
    "website": "https://lancedb.com",
    "docs": "https://docs.lancedb.com/",
    "keyUrl": "https://lancedb.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Multimodal vector database built on the Lance format",
    "bestFor": "Teams already on LanceDB or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Rust",
      "Java"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "langfuse",
    "name": "Langfuse",
    "category": "ai",
    "website": "https://langfuse.com",
    "docs": "https://langfuse.com/docs",
    "keyUrl": "https://langfuse.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Open-source LLM observability, evals, and prompt CMS",
    "bestFor": "Teams already on Langfuse or shopping the ai & machine learning category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "langsmith",
    "name": "LangSmith",
    "category": "ai",
    "website": "https://langchain.com",
    "docs": "https://docs.smith.langchain.com/",
    "keyUrl": "https://langchain.com",
    "pricing": "Freemium",
    "freeTier": "5k traces/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k traces/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "LLM tracing, evaluation, and prompt management",
    "bestFor": "Teams already on LangChain or shopping the ai & machine learning category; there is a free tier (5k traces/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "launchdarkly",
    "name": "LaunchDarkly",
    "category": "observability",
    "website": "https://launchdarkly.com",
    "docs": "https://docs.launchdarkly.com/",
    "keyUrl": "https://launchdarkly.com",
    "pricing": "Subscription",
    "freeTier": "14-day trial",
    "pricingNotes": "Paid pricing; quoted limit: 14-day trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Feature flag management and experimentation platform",
    "bestFor": "Teams already on LaunchDarkly or shopping the analytics & monitoring category; there is a free tier (14-day trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin",
      "Rust"
    ],
    "install": null,
    "caps": [
      "feature_flags",
      "ab_testing"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "leonardo-ai",
    "name": "Leonardo.Ai",
    "category": "ai",
    "website": "https://leonardo.ai",
    "docs": "https://docs.leonardo.ai/",
    "keyUrl": "https://leonardo.ai",
    "pricing": "Freemium",
    "freeTier": "Daily free tokens",
    "pricingNotes": "Freemium pricing; quoted limit: Daily free tokens. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Generative image and asset creation API",
    "bestFor": "Teams already on Canva or shopping the ai & machine learning category; there is a free tier (Daily free tokens) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "line-messaging-api",
    "name": "LINE Messaging API",
    "category": "messaging",
    "website": "https://line.me",
    "docs": "https://developers.line.me/",
    "keyUrl": "https://line.me",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Send and receive LINE messages and rich menus",
    "bestFor": "Teams already on LY Corporation or shopping the email & messaging category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "listen-notes",
    "name": "Listen Notes",
    "category": "storage",
    "website": "https://listennotes.com",
    "docs": "https://listennotes.com/api",
    "keyUrl": "https://listennotes.com",
    "pricing": "Freemium",
    "freeTier": "Free test plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free test plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Podcast search, episodes, and metadata API",
    "bestFor": "Teams already on Listen Notes or shopping the storage & media category; there is a free tier (Free test plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "search",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "lithic",
    "name": "Lithic",
    "category": "payments",
    "website": "https://lithic.com",
    "docs": "https://docs.lithic.com/",
    "keyUrl": "https://lithic.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Card issuing and virtual card program API",
    "bestFor": "Teams already on Lithic or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "livepeer",
    "name": "Livepeer",
    "category": "storage",
    "website": "https://livepeer.org",
    "docs": "https://docs.livepeer.org/",
    "keyUrl": "https://livepeer.org",
    "pricing": "Usage Based",
    "freeTier": "1000 min free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1000 min free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Decentralized video transcoding and streaming API",
    "bestFor": "Teams already on Livepeer or shopping the storage & media category; there is a free tier (1000 min free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "livepeer-studio",
    "name": "Livepeer Studio",
    "category": "media",
    "website": "https://livepeer.org",
    "docs": "https://livepeer.org/docs/api-reference",
    "keyUrl": "https://livepeer.org",
    "pricing": "Usage Based",
    "freeTier": "1000 min free",
    "pricingNotes": "Usage-based pricing; quoted limit: 1000 min free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Decentralized live streaming and transcoding APIs",
    "bestFor": "Teams already on Livepeer or shopping the voice & video category; there is a free tier (1000 min free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust"
    ],
    "install": null,
    "caps": [
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "loginllama",
    "name": "LoginLlama",
    "category": "auth",
    "website": "https://loginllama.app",
    "docs": "https://loginllama.app/docs",
    "keyUrl": "https://loginllama.app",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Suspicious login detection and scoring API",
    "bestFor": "Teams already on LoginLlama or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "loginradius",
    "name": "LoginRadius",
    "category": "auth",
    "website": "https://loginradius.com",
    "docs": "https://loginradius.com/docs",
    "keyUrl": "https://loginradius.com",
    "pricing": "Freemium",
    "freeTier": "Free developer plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free developer plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 55,
    "docsScore": 58,
    "community": 52,
    "reliability": 59,
    "scalability": 58,
    "description": "Consumer identity with social login and SSO",
    "bestFor": "Teams already on LoginRadius or shopping the authentication category; there is a free tier (Free developer plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "logrocket",
    "name": "LogRocket",
    "category": "observability",
    "website": "https://logrocket.com",
    "docs": "https://logrocket.com/docs",
    "keyUrl": "https://app.logrocket.com",
    "pricing": "Freemium",
    "freeTier": "1k sessions/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k sessions/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Session replay, product analytics, and error tracking",
    "bestFor": "Teams already on LogRocket or shopping the analytics & monitoring category; there is a free tier (1k sessions/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "error_monitoring",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "logto",
    "name": "Logto",
    "category": "auth",
    "website": "https://logto.io",
    "docs": "https://logto.io/docs",
    "keyUrl": "https://logto.io",
    "pricing": "Freemium",
    "freeTier": "5k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Open-source Auth0 alternative with prebuilt UI",
    "bestFor": "Teams already on Silverhand or shopping the authentication category; there is a free tier (5k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "PHP",
      ".NET",
      "Swift"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "logz-io",
    "name": "Logz.io",
    "category": "observability",
    "website": "https://logz.io",
    "docs": "https://docs.logz.io/",
    "keyUrl": "https://logz.io",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Managed ELK, Prometheus, and distributed tracing",
    "bestFor": "Teams already on Logz.io or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "looker",
    "name": "Looker",
    "category": "observability",
    "website": "https://looker.com",
    "docs": "https://cloud.google.com/looker/docs/reference/looker-api/",
    "keyUrl": "https://looker.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "BI platform with modeling and embedded analytics API",
    "bestFor": "Teams already on Google or shopping the analytics & monitoring category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET",
      "Kotlin",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "loops",
    "name": "Loops",
    "category": "messaging",
    "website": "https://loops.so",
    "docs": "https://loops.so/docs",
    "keyUrl": "https://loops.so",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Email for SaaS with transactional and campaign APIs",
    "bestFor": "Teams already on Loops or shopping the email & messaging category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "lovo-genny",
    "name": "LOVO Genny",
    "category": "ai",
    "website": "https://lovo.ai",
    "docs": "https://docs.genny.lovo.ai/",
    "keyUrl": "https://lovo.ai",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "AI voice generation and dubbing API",
    "bestFor": "Teams already on LOVO or shopping the ai & machine learning category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "lucidworks-fusion",
    "name": "Lucidworks Fusion",
    "category": "search",
    "website": "https://lucidworks.com",
    "docs": "https://docs.lucidworks.com/",
    "keyUrl": "https://lucidworks.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Enterprise search and AI-powered discovery platform",
    "bestFor": "Teams already on Lucidworks or shopping the search & vector category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Java",
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "luma-dream-machine",
    "name": "Luma Dream Machine",
    "category": "ai",
    "website": "https://lumalabs.ai",
    "docs": "https://docs.lumalabs.ai/",
    "keyUrl": "https://lumalabs.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credits",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Text and image to video generation API",
    "bestFor": "Teams already on Luma AI or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "m-pesa-daraja",
    "name": "M-Pesa Daraja",
    "category": "payments",
    "website": "https://safaricom.co.ke",
    "docs": "https://developer.safaricom.co.ke/",
    "keyUrl": "https://safaricom.co.ke",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 57,
    "docsScore": 59,
    "community": 54,
    "reliability": 60,
    "scalability": 60,
    "description": "Kenyan mobile money payments and B2C disbursements",
    "bestFor": "Teams already on Safaricom or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "magic",
    "name": "Magic",
    "category": "auth",
    "website": "https://magic.link",
    "docs": "https://magic.link/docs",
    "keyUrl": "https://magic.link",
    "pricing": "Freemium",
    "freeTier": "1k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Passwordless login and embedded wallet auth",
    "bestFor": "Teams already on Magic Labs or shopping the authentication category; there is a free tier (1k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mailchimp-marketing",
    "name": "Mailchimp Marketing",
    "category": "messaging",
    "website": "https://mailchimp.com",
    "docs": "https://mailchimp.com/developer/marketing/api/",
    "keyUrl": "https://mailchimp.com",
    "pricing": "Freemium",
    "freeTier": "Free plan limited",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan limited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Email campaigns, audiences, and automation API",
    "bestFor": "Teams already on Intuit or shopping the email & messaging category; there is a free tier (Free plan limited) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mailchimp-transactional",
    "name": "Mailchimp Transactional",
    "category": "messaging",
    "website": "https://mailchimp.com",
    "docs": "https://mailchimp.com/developer/transactional/api/",
    "keyUrl": "https://mailchimp.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Block-based pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Transactional email delivery (formerly Mandrill)",
    "bestFor": "Teams already on Intuit or shopping the email & messaging category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mailersend",
    "name": "MailerSend",
    "category": "messaging",
    "website": "https://mailersend.com",
    "docs": "https://developers.mailersend.com/",
    "keyUrl": "https://mailersend.com",
    "pricing": "Freemium",
    "freeTier": "3k emails/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 3k emails/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Transactional email, SMS, and inbound routing",
    "bestFor": "Teams already on MailerLite or shopping the email & messaging category; there is a free tier (3k emails/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email",
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mailjet",
    "name": "Mailjet",
    "category": "messaging",
    "website": "https://mailjet.com",
    "docs": "https://developers.mailjet.com/",
    "keyUrl": "https://mailjet.com",
    "pricing": "Freemium",
    "freeTier": "6k emails/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 6k emails/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Transactional and marketing email with template API",
    "bestFor": "Teams already on Sinch or shopping the email & messaging category; there is a free tier (6k emails/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mailparser",
    "name": "Mailparser",
    "category": "messaging",
    "website": "https://mailparser.io",
    "docs": "https://docs.mailparser.io/",
    "keyUrl": "https://mailparser.io",
    "pricing": "Freemium",
    "freeTier": "Trial available",
    "pricingNotes": "Freemium pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Extract structured data from inbound emails",
    "bestFor": "Teams already on Mailparser or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "marqeta",
    "name": "Marqeta",
    "category": "payments",
    "website": "https://marqeta.com",
    "docs": "https://developers.marqeta.com/",
    "keyUrl": "https://marqeta.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 55,
    "docsScore": 58,
    "community": 52,
    "reliability": 59,
    "scalability": 58,
    "description": "Modern card issuing and payment processing platform",
    "bestFor": "Teams already on Marqeta or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "marqo",
    "name": "Marqo",
    "category": "search",
    "website": "https://marqo.ai",
    "docs": "https://docs.marqo.ai/",
    "keyUrl": "https://marqo.ai",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "End-to-end multimodal vector search engine",
    "bestFor": "Teams already on Marqo or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "materialize",
    "name": "Materialize",
    "category": "backend",
    "website": "https://materialize.com",
    "docs": "https://docs.materialize.com/",
    "keyUrl": "https://materialize.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Streaming SQL database with incremental views",
    "bestFor": "Teams already on Materialize or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "database",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "matomo",
    "name": "Matomo",
    "category": "observability",
    "website": "https://matomo.org",
    "docs": "https://developers.matomo.org/",
    "keyUrl": "https://matomo.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Privacy-focused open-source web analytics API",
    "bestFor": "Teams already on Matomo or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "PHP",
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "matrix-client-server-api",
    "name": "Matrix Client-Server API",
    "category": "messaging",
    "website": "https://matrix.org",
    "docs": "https://spec.matrix.org/latest/client-server-api/",
    "keyUrl": "https://matrix.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Open standard for decentralized real-time communication",
    "bestFor": "Teams already on Matrix.org or shopping the email & messaging category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Rust",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "realtime",
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mattermost",
    "name": "Mattermost",
    "category": "messaging",
    "website": "https://mattermost.com",
    "docs": "https://developers.mattermost.com/",
    "keyUrl": "https://mattermost.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Open-source team messaging with full REST API",
    "bestFor": "Teams already on Mattermost or shopping the email & messaging category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "maxio",
    "name": "Maxio",
    "category": "payments",
    "website": "https://maxio.com",
    "docs": "https://developers.maxio.com/",
    "keyUrl": "https://maxio.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "B2B SaaS billing and financial operations (Chargify)",
    "bestFor": "Teams already on Maxio or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Ruby",
      "Python",
      "PHP",
      ".NET",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "meeting-baas",
    "name": "Meeting BaaS",
    "category": "media",
    "website": "https://meetingbaas.com",
    "docs": "https://docs.meetingbaas.com/",
    "keyUrl": "https://meetingbaas.com",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "Open meeting bots as a service for transcripts",
    "bestFor": "Teams already on Meeting BaaS or shopping the voice & video category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "meilisearch-cloud",
    "name": "Meilisearch Cloud",
    "category": "search",
    "website": "https://meilisearch.com",
    "docs": "https://meilisearch.com/docs",
    "keyUrl": "https://cloud.meilisearch.com",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Lightning-fast typo-tolerant open-source search",
    "bestFor": "Teams already on Meilisearch or shopping the search & vector category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java",
      ".NET",
      "Rust",
      "Swift",
      "Dart"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "melio",
    "name": "Melio",
    "category": "payments",
    "website": "https://meliopayments.com",
    "docs": "https://developers.meliopayments.com/",
    "keyUrl": "https://meliopayments.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Partner only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Small-business bill payment and AP automation API",
    "bestFor": "Teams already on Melio or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "memgraph",
    "name": "Memgraph",
    "category": "backend",
    "website": "https://memgraph.com",
    "docs": "https://docs.memgraph.com/",
    "keyUrl": "https://memgraph.com",
    "pricing": "Open Source",
    "freeTier": "Community edition free",
    "pricingNotes": "Open Source pricing; quoted limit: Community edition free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "In-memory graph database with streaming support",
    "bestFor": "Teams already on Memgraph or shopping the database & backend category; there is a free tier (Community edition free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      "Rust",
      "PHP"
    ],
    "install": null,
    "caps": [
      "database",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mercadopago",
    "name": "MercadoPago",
    "category": "payments",
    "website": "https://mercadopago.com",
    "docs": "https://developers.mercadopago.com/",
    "keyUrl": "https://mercadopago.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Latin American payments, checkout, and QR",
    "bestFor": "Teams already on MercadoLibre or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby",
      "Go"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "messagebird",
    "name": "MessageBird",
    "category": "messaging",
    "website": "https://bird.com",
    "docs": "https://developers.bird.com/",
    "keyUrl": "https://bird.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Omnichannel messaging, voice, and email platform",
    "bestFor": "Teams already on Bird or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "metabase",
    "name": "Metabase",
    "category": "observability",
    "website": "https://metabase.com",
    "docs": "https://docs.metabase.com/",
    "keyUrl": "https://metabase.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Open-source BI with full REST API",
    "bestFor": "Teams already on Metabase or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "metronome",
    "name": "Metronome",
    "category": "payments",
    "website": "https://metronome.com",
    "docs": "https://docs.metronome.com/",
    "keyUrl": "https://metronome.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Real-time usage-based billing infrastructure",
    "bestFor": "Teams already on Metronome or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "realtime",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mezmo",
    "name": "Mezmo",
    "category": "observability",
    "website": "https://mezmo.com",
    "docs": "https://docs.mezmo.com/",
    "keyUrl": "https://mezmo.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Log management and telemetry pipeline APIs",
    "bestFor": "Teams already on Mezmo or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "logging"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "microsoft-azure-communication-services",
    "name": "Microsoft Azure Communication Services",
    "category": "media",
    "website": "https://azure.microsoft.com",
    "docs": "https://learn.microsoft.com/azure/communication-services/",
    "keyUrl": "https://azure.microsoft.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Voice, video, SMS, and chat as managed Azure APIs",
    "bestFor": "Teams already on Microsoft or shopping the voice & video category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "sms",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "microsoft-clarity",
    "name": "Microsoft Clarity",
    "category": "observability",
    "website": "https://microsoft.com",
    "docs": "https://learn.microsoft.com/clarity/",
    "keyUrl": "https://microsoft.com",
    "pricing": "Free",
    "freeTier": "Free unlimited",
    "pricingNotes": "Free pricing; quoted limit: Free unlimited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Free heatmaps, session recordings, and data export API",
    "bestFor": "Teams already on Microsoft or shopping the analytics & monitoring category; there is a free tier (Free unlimited) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "microsoft-entra-id",
    "name": "Microsoft Entra ID",
    "category": "auth",
    "website": "https://microsoft.com",
    "docs": "https://learn.microsoft.com/entra/",
    "keyUrl": "https://microsoft.com",
    "pricing": "Freemium",
    "freeTier": "Throttled per tenant",
    "pricingNotes": "Freemium pricing; quoted limit: Throttled per tenant. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 91,
    "docsScore": 90,
    "community": 86,
    "reliability": 89,
    "scalability": 87,
    "description": "Cloud identity and access management via Graph API",
    "bestFor": "Teams already on Microsoft or shopping the authentication category; there is a free tier (Throttled per tenant) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "microsoft-onedrive",
    "name": "Microsoft OneDrive",
    "category": "storage",
    "website": "https://microsoft.com",
    "docs": "https://learn.microsoft.com/graph/onedrive-concept-overview",
    "keyUrl": "https://microsoft.com",
    "pricing": "Freemium",
    "freeTier": "Throttled per tenant",
    "pricingNotes": "Freemium pricing; quoted limit: Throttled per tenant. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 78,
    "docsScore": 78,
    "community": 74,
    "reliability": 78,
    "scalability": 76,
    "description": "File storage and sharing via Microsoft Graph",
    "bestFor": "Teams already on Microsoft or shopping the storage & media category; there is a free tier (Throttled per tenant) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "microsoft-teams",
    "name": "Microsoft Teams",
    "category": "messaging",
    "website": "https://microsoft.com",
    "docs": "https://learn.microsoft.com/graph/teams-concept-overview",
    "keyUrl": "https://microsoft.com",
    "pricing": "Freemium",
    "freeTier": "Throttled per tenant",
    "pricingNotes": "Freemium pricing; quoted limit: Throttled per tenant. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Teams messaging, meetings, and apps via Graph API",
    "bestFor": "Teams already on Microsoft or shopping the email & messaging category; there is a free tier (Throttled per tenant) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "video_calling",
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "millionverifier",
    "name": "MillionVerifier",
    "category": "messaging",
    "website": "https://millionverifier.com",
    "docs": "https://developer.millionverifier.com/",
    "keyUrl": "https://millionverifier.com",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "Fast bulk email list verification API",
    "bestFor": "Teams already on MillionVerifier or shopping the email & messaging category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "milvus",
    "name": "Milvus",
    "category": "search",
    "website": "https://milvus.io",
    "docs": "https://milvus.io/docs",
    "keyUrl": "https://milvus.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Open-source vector database for billion-scale search",
    "bestFor": "Teams already on LF AI & Data or shopping the search & vector category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "Rust"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "minio",
    "name": "MinIO",
    "category": "storage",
    "website": "https://min.io",
    "docs": "https://min.io/docs",
    "keyUrl": "https://min.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "High-performance S3-compatible self-hosted object store",
    "bestFor": "Teams already on MinIO or shopping the storage & media category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "missive",
    "name": "Missive",
    "category": "messaging",
    "website": "https://missiveapp.com",
    "docs": "https://missiveapp.com/help/api-documentation",
    "keyUrl": "https://missiveapp.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 20,
    "docsScore": 26,
    "community": 19,
    "reliability": 29,
    "scalability": 30,
    "description": "Team inbox and collaborative email API",
    "bestFor": "Teams already on Missive or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mixedbread",
    "name": "Mixedbread",
    "category": "ai",
    "website": "https://mixedbread.com",
    "docs": "https://mixedbread.com/docs",
    "keyUrl": "https://mixedbread.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Embedding, reranking, and vector store APIs",
    "bestFor": "Teams already on Mixedbread or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "vector_search",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "modal",
    "name": "Modal",
    "category": "ai",
    "website": "https://modal.com",
    "docs": "https://modal.com/docs",
    "keyUrl": "https://modal.com",
    "pricing": "Usage Based",
    "freeTier": "$30/mo free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: $30/mo free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Serverless GPU compute for AI workloads",
    "bestFor": "Teams already on Modal or shopping the ai & machine learning category; there is a free tier ($30/mo free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mode",
    "name": "Mode",
    "category": "observability",
    "website": "https://mode.com",
    "docs": "https://mode.com/developer/",
    "keyUrl": "https://mode.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Collaborative analytics platform with REST API",
    "bestFor": "Teams already on ThoughtSpot or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "R"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mollie",
    "name": "Mollie",
    "category": "payments",
    "website": "https://mollie.com",
    "docs": "https://mollie.com/docs",
    "keyUrl": "https://mollie.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "European payments with local methods and subscriptions",
    "bestFor": "Teams already on Mollie or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments",
      "subscriptions"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "momento",
    "name": "Momento",
    "category": "backend",
    "website": "https://gomomento.com",
    "docs": "https://docs.gomomento.com/",
    "keyUrl": "https://gomomento.com",
    "pricing": "Freemium",
    "freeTier": "50GB/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 50GB/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Serverless cache, topics, and leaderboard APIs",
    "bestFor": "Teams already on Momento or shopping the database & backend category; there is a free tier (50GB/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java",
      ".NET",
      "PHP",
      "Rust"
    ],
    "install": null,
    "caps": [
      "caching",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mongodb-atlas-vector-search",
    "name": "MongoDB Atlas Vector Search",
    "category": "search",
    "website": "https://mongodb.com",
    "docs": "https://mongodb.com/docs/atlas/atlas-vector-search/",
    "keyUrl": "https://cloud.mongodb.com",
    "pricing": "Freemium",
    "freeTier": "Free M0 cluster",
    "pricingNotes": "Freemium pricing; quoted limit: Free M0 cluster. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Native vector search inside Atlas collections",
    "bestFor": "Teams already on MongoDB or shopping the search & vector category; there is a free tier (Free M0 cluster) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "moonpay",
    "name": "MoonPay",
    "category": "payments",
    "website": "https://moonpay.com",
    "docs": "https://docs.moonpay.com/",
    "keyUrl": "https://moonpay.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Fiat-to-crypto on-ramp and off-ramp widget API",
    "bestFor": "Teams already on MoonPay or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "moonshot-ai-kimi",
    "name": "Moonshot AI Kimi",
    "category": "ai",
    "website": "https://moonshot.ai",
    "docs": "https://platform.moonshot.ai/docs",
    "keyUrl": "https://moonshot.ai",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Long-context Kimi models with agentic tool use",
    "bestFor": "Teams already on Moonshot AI or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "motherduck",
    "name": "MotherDuck",
    "category": "backend",
    "website": "https://motherduck.com",
    "docs": "https://docs.motherduck.com/",
    "keyUrl": "https://motherduck.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Serverless DuckDB-powered analytics in the cloud",
    "bestFor": "Teams already on MotherDuck or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "hosting",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mparticle",
    "name": "mParticle",
    "category": "observability",
    "website": "https://mparticle.com",
    "docs": "https://developers.mparticle.com/",
    "keyUrl": "https://mparticle.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Enterprise customer data platform and identity resolution",
    "bestFor": "Teams already on Rokt or shopping the analytics & monitoring category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "crm",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "murf-ai",
    "name": "Murf AI",
    "category": "ai",
    "website": "https://murf.ai",
    "docs": "https://murf.ai/api",
    "keyUrl": "https://murf.ai",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Studio-quality AI voiceover generation API",
    "bestFor": "Teams already on Murf or shopping the ai & machine learning category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mux-live-streaming",
    "name": "Mux Live Streaming",
    "category": "media",
    "website": "https://mux.com",
    "docs": "https://mux.com/docs/guides/live-streaming",
    "keyUrl": "https://dashboard.mux.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Live video ingest, transcoding, and playback API",
    "bestFor": "Teams already on Mux or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mux-video",
    "name": "Mux Video",
    "category": "storage",
    "website": "https://mux.com",
    "docs": "https://docs.mux.com/",
    "keyUrl": "https://dashboard.mux.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Video encoding, streaming, and real-time analytics API",
    "bestFor": "Teams already on Mux or shopping the storage & media category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java",
      ".NET",
      "Elixir"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "realtime",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "mx",
    "name": "MX",
    "category": "payments",
    "website": "https://mx.com",
    "docs": "https://developers.mx.com/",
    "keyUrl": "https://mx.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Bank data aggregation, cleansing, and insights",
    "bestFor": "Teams already on MX Technologies or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "myscale",
    "name": "MyScale",
    "category": "search",
    "website": "https://myscale.com",
    "docs": "https://docs.myscale.com/",
    "keyUrl": "https://myscale.com",
    "pricing": "Freemium",
    "freeTier": "Free pod tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free pod tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "SQL vector database built on ClickHouse",
    "bestFor": "Teams already on MyScale or shopping the search & vector category; there is a free tier (Free pod tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nanonets",
    "name": "Nanonets",
    "category": "ai",
    "website": "https://nanonets.com",
    "docs": "https://docs.nanonets.com/",
    "keyUrl": "https://nanonets.com",
    "pricing": "Freemium",
    "freeTier": "Free trial pages",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial pages. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Intelligent document processing and OCR workflows",
    "bestFor": "Teams already on Nanonets or shopping the ai & machine learning category; there is a free tier (Free trial pages) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nebius-ai-studio",
    "name": "Nebius AI Studio",
    "category": "ai",
    "website": "https://nebius.com",
    "docs": "https://docs.nebius.com/",
    "keyUrl": "https://nebius.com",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "European inference platform for open models",
    "bestFor": "Teams already on Nebius or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "neo4j-aura",
    "name": "Neo4j Aura",
    "category": "backend",
    "website": "https://neo4j.com",
    "docs": "https://docs.neo4j.com/",
    "keyUrl": "https://neo4j.com",
    "pricing": "Freemium",
    "freeTier": "Free AuraDB tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free AuraDB tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Managed graph database with Cypher query API",
    "bestFor": "Teams already on Neo4j or shopping the database & backend category; there is a free tier (Free AuraDB tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "netlify-functions",
    "name": "Netlify Functions",
    "category": "backend",
    "website": "https://netlify.com",
    "docs": "https://netlify.com/docs/functions",
    "keyUrl": "https://app.netlify.com/user/applications",
    "pricing": "Freemium",
    "freeTier": "125k invocations/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 125k invocations/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Serverless functions deployed with your site",
    "bestFor": "Teams already on Netlify or shopping the database & backend category; there is a free tier (125k invocations/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "neverbounce",
    "name": "NeverBounce",
    "category": "messaging",
    "website": "https://neverbounce.com",
    "docs": "https://developers.neverbounce.com/",
    "keyUrl": "https://neverbounce.com",
    "pricing": "Freemium",
    "freeTier": "1k free credits",
    "pricingNotes": "Freemium pricing; quoted limit: 1k free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Real-time email verification and list cleaning",
    "bestFor": "Teams already on ZoomInfo or shopping the email & messaging category; there is a free tier (1k free credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "new-relic",
    "name": "New Relic",
    "category": "observability",
    "website": "https://newrelic.com",
    "docs": "https://docs.newrelic.com/",
    "keyUrl": "https://one.newrelic.com/api-keys",
    "pricing": "Freemium",
    "freeTier": "100GB/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 100GB/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Full-stack observability with NerdGraph API",
    "bestFor": "Teams already on New Relic or shopping the analytics & monitoring category; there is a free tier (100GB/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ngrok",
    "name": "ngrok",
    "category": "backend",
    "website": "https://ngrok.com",
    "docs": "https://docs.ngrok.com/",
    "keyUrl": "https://ngrok.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Secure ingress, tunnels, and API gateway for local services",
    "bestFor": "Teams already on ngrok or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nhost",
    "name": "Nhost",
    "category": "backend",
    "website": "https://nhost.io",
    "docs": "https://nhost.io/docs",
    "keyUrl": "https://nhost.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Postgres, Hasura GraphQL, auth, and storage backend",
    "bestFor": "Teams already on Nhost or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Dart"
    ],
    "install": null,
    "caps": [
      "database",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nhost-auth",
    "name": "Nhost Auth",
    "category": "auth",
    "website": "https://nhost.io",
    "docs": "https://nhost.io/docs",
    "keyUrl": "https://nhost.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 39,
    "docsScore": 43,
    "community": 37,
    "reliability": 45,
    "scalability": 45,
    "description": "GraphQL backend auth with Hasura permissions",
    "bestFor": "Teams already on Nhost or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Dart"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nice-cxone",
    "name": "NICE CXone",
    "category": "media",
    "website": "https://nice.com",
    "docs": "https://developers.nice.com/",
    "keyUrl": "https://nice.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Enterprise contact center and workforce APIs",
    "bestFor": "Teams already on NICE or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nomic-atlas",
    "name": "Nomic Atlas",
    "category": "ai",
    "website": "https://nomic.ai",
    "docs": "https://docs.nomic.ai/",
    "keyUrl": "https://nomic.ai",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Embeddings and dataset visualization API",
    "bestFor": "Teams already on Nomic AI or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nowpayments",
    "name": "NOWPayments",
    "category": "payments",
    "website": "https://nowpayments.io",
    "docs": "https://nowpayments.io/doc",
    "keyUrl": "https://nowpayments.io",
    "pricing": "Usage Based",
    "freeTier": "0.5% fee",
    "pricingNotes": "Usage-based pricing; quoted limit: 0.5% fee. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Non-custodial crypto payment gateway API",
    "bestFor": "Teams already on NOWPayments or shopping the payments & billing category; there is a free tier (0.5% fee) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nuclia",
    "name": "Nuclia",
    "category": "search",
    "website": "https://nuclia.com",
    "docs": "https://docs.nuclia.com/",
    "keyUrl": "https://nuclia.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "RAG-as-a-service search over unstructured data",
    "bestFor": "Teams already on Progress or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nutrient-document-engine",
    "name": "Nutrient Document Engine",
    "category": "storage",
    "website": "https://nutrient.io",
    "docs": "https://nutrient.io/docs",
    "keyUrl": "https://nutrient.io",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "PDF viewing, editing, and processing (formerly PSPDFKit)",
    "bestFor": "Teams already on Nutrient or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nuvei",
    "name": "Nuvei",
    "category": "payments",
    "website": "https://nuvei.com",
    "docs": "https://developers.nuvei.com/",
    "keyUrl": "https://nuvei.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 53,
    "docsScore": 56,
    "community": 50,
    "reliability": 57,
    "scalability": 56,
    "description": "Global payment orchestration with 200+ methods",
    "bestFor": "Teams already on Nuvei or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nvidia-nim",
    "name": "NVIDIA NIM",
    "category": "ai",
    "website": "https://nvidia.com",
    "docs": "https://docs.nvidia.com/nim/",
    "keyUrl": "https://nvidia.com",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Optimized inference microservices for open models",
    "bestFor": "Teams already on NVIDIA or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "nylas",
    "name": "Nylas",
    "category": "messaging",
    "website": "https://nylas.com",
    "docs": "https://developers.nylas.com/",
    "keyUrl": "https://nylas.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Unified email, calendar, and contacts API",
    "bestFor": "Teams already on Nylas or shopping the email & messaging category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Ruby",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "email",
      "scheduling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ocr-space",
    "name": "OCR.space",
    "category": "ai",
    "website": "https://ocr.space",
    "docs": "https://ocr.space/ocrapi",
    "keyUrl": "https://ocr.space",
    "pricing": "Freemium",
    "freeTier": "25k requests/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 25k requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Free OCR API for images and PDFs",
    "bestFor": "Teams already on OCR.space or shopping the ai & machine learning category; there is a free tier (25k requests/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "okta-workforce-identity",
    "name": "Okta Workforce Identity",
    "category": "auth",
    "website": "https://okta.com",
    "docs": "https://developers.okta.com/",
    "keyUrl": "https://developer.okta.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: 600-1200 req/min per org. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 92,
    "docsScore": 91,
    "community": 87,
    "reliability": 90,
    "scalability": 88,
    "description": "Enterprise SSO, MFA, and lifecycle management APIs",
    "bestFor": "Teams already on Okta or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "onelogin",
    "name": "OneLogin",
    "category": "auth",
    "website": "https://onelogin.com",
    "docs": "https://developers.onelogin.com/",
    "keyUrl": "https://onelogin.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Rate limited per plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 61,
    "docsScore": 63,
    "community": 58,
    "reliability": 64,
    "scalability": 63,
    "description": "Unified access management and SSO APIs",
    "bestFor": "Teams already on One Identity or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "onfido",
    "name": "Onfido",
    "category": "auth",
    "website": "https://onfido.com",
    "docs": "https://developers.onfido.com/",
    "keyUrl": "https://onfido.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Document and biometric identity verification",
    "bestFor": "Teams already on Entrust or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "openai-api",
    "name": "OpenAI API",
    "category": "ai",
    "website": "https://openai.com",
    "docs": "https://platform.openai.com/docs",
    "keyUrl": "https://platform.openai.com/api-keys",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 100,
    "docsScore": 98,
    "community": 95,
    "reliability": 97,
    "scalability": 94,
    "description": "GPT models, embeddings, images, audio, and assistants",
    "bestFor": "Teams already on OpenAI or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET",
      "Java",
      "Go",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "llm",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "openai-embeddings",
    "name": "OpenAI Embeddings",
    "category": "search",
    "website": "https://openai.com",
    "docs": "https://platform.openai.com/docs/guides/embeddings",
    "keyUrl": "https://platform.openai.com/api-keys",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "Text embedding models for search and clustering",
    "bestFor": "Teams already on OpenAI or shopping the search & vector category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "openai-realtime-api",
    "name": "OpenAI Realtime API",
    "category": "media",
    "website": "https://openai.com",
    "docs": "https://platform.openai.com/docs/guides/realtime",
    "keyUrl": "https://platform.openai.com/api-keys",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per minute. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Low-latency speech-to-speech conversational models",
    "bestFor": "Teams already on OpenAI or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "realtime",
      "speech_to_text"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "websocket",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "openfga",
    "name": "OpenFGA",
    "category": "auth",
    "website": "https://openfga.dev",
    "docs": "https://openfga.dev/docs",
    "keyUrl": "https://openfga.dev",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 55,
    "docsScore": 58,
    "community": 52,
    "reliability": 59,
    "scalability": 58,
    "description": "Open-source fine-grained authorization based on Zanzibar",
    "bestFor": "Teams already on CNCF or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "opensearch",
    "name": "OpenSearch",
    "category": "search",
    "website": "https://opensearch.org",
    "docs": "https://opensearch.org/docs",
    "keyUrl": "https://opensearch.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Open-source search and observability suite",
    "bestFor": "Teams already on OpenSearch or shopping the search & vector category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "opentelemetry",
    "name": "OpenTelemetry",
    "category": "observability",
    "website": "https://opentelemetry.io",
    "docs": "https://opentelemetry.io/docs",
    "keyUrl": null,
    "pricing": "Open Source",
    "freeTier": "Free standard",
    "pricingNotes": "Open Source pricing; quoted limit: Free standard. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Vendor-neutral telemetry collection standard and SDKs",
    "bestFor": "Teams already on CNCF or shopping the analytics & monitoring category; there is a free tier (Free standard) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust",
      "Swift"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "none",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "opsgenie",
    "name": "Opsgenie",
    "category": "observability",
    "website": "https://atlassian.com",
    "docs": "https://docs.opsgenie.com/docs/api-overview",
    "keyUrl": "https://atlassian.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Alerting and on-call management API",
    "bestFor": "Teams already on Atlassian or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "optimizely",
    "name": "Optimizely",
    "category": "observability",
    "website": "https://optimizely.com",
    "docs": "https://developers.optimizely.com/",
    "keyUrl": "https://optimizely.com",
    "pricing": "Subscription",
    "freeTier": "Free rollouts tier",
    "pricingNotes": "Paid pricing; quoted limit: Free rollouts tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Experimentation, personalization, and content APIs",
    "bestFor": "Teams already on Optimizely or shopping the analytics & monitoring category; there is a free tier (Free rollouts tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift"
    ],
    "install": null,
    "caps": [
      "ab_testing",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "orama",
    "name": "Orama",
    "category": "search",
    "website": "https://orama.com",
    "docs": "https://docs.orama.com/",
    "keyUrl": "https://orama.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Full-text, vector, and hybrid search that runs anywhere",
    "bestFor": "Teams already on Orama or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "orb",
    "name": "Orb",
    "category": "payments",
    "website": "https://withorb.com",
    "docs": "https://docs.withorb.com/",
    "keyUrl": "https://withorb.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Demo available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Usage-based billing and metering for developer products",
    "bestFor": "Teams already on Orb or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ory-hydra",
    "name": "Ory Hydra",
    "category": "auth",
    "website": "https://ory.sh",
    "docs": "https://ory.sh/docs/hydra",
    "keyUrl": "https://ory.sh",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Certified OAuth2 and OpenID Connect provider",
    "bestFor": "Teams already on Ory or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ory-kratos",
    "name": "Ory Kratos",
    "category": "auth",
    "website": "https://ory.sh",
    "docs": "https://ory.sh/docs/kratos",
    "keyUrl": "https://ory.sh",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Headless identity and user management server",
    "bestFor": "Teams already on Ory or shopping the authentication category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "oso-cloud",
    "name": "Oso Cloud",
    "category": "auth",
    "website": "https://osohq.com",
    "docs": "https://docs.osohq.com/",
    "keyUrl": "https://osohq.com",
    "pricing": "Freemium",
    "freeTier": "Free dev tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Authorization service with declarative Polar policies",
    "bestFor": "Teams already on Oso or shopping the authentication category; there is a free tier (Free dev tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Ruby",
      "Java",
      "Rust"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "otter-ai",
    "name": "Otter.ai",
    "category": "media",
    "website": "https://otter.ai",
    "docs": "https://otter.ai/api",
    "keyUrl": "https://otter.ai",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Meeting notes and transcription platform",
    "bestFor": "Teams already on Otter or shopping the voice & video category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "outseta",
    "name": "Outseta",
    "category": "payments",
    "website": "https://outseta.com",
    "docs": "https://go.outseta.com/support/kb",
    "keyUrl": "https://outseta.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "All-in-one SaaS billing, CRM, and auth",
    "bestFor": "Teams already on Outseta or shopping the payments & billing category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "crm",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "oxylabs-serp-scraper",
    "name": "Oxylabs SERP Scraper",
    "category": "search",
    "website": "https://oxylabs.io",
    "docs": "https://docs.oxylabs.io/",
    "keyUrl": "https://oxylabs.io",
    "pricing": "Usage Based",
    "freeTier": "Free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Enterprise search results scraping API",
    "bestFor": "Teams already on Oxylabs or shopping the search & vector category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "search",
      "web_scraping"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pagar-me",
    "name": "Pagar.me",
    "category": "payments",
    "website": "https://pagar.me",
    "docs": "https://docs.pagar.me/",
    "keyUrl": "https://pagar.me",
    "pricing": "Usage Based",
    "freeTier": "Test keys free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test keys free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 41,
    "docsScore": 45,
    "community": 39,
    "reliability": 47,
    "scalability": 47,
    "description": "Brazilian payment gateway with split payments",
    "bestFor": "Teams already on Stone or shopping the payments & billing category; there is a free tier (Test keys free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Ruby",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pagerduty",
    "name": "PagerDuty",
    "category": "observability",
    "website": "https://pagerduty.com",
    "docs": "https://developers.pagerduty.com/",
    "keyUrl": "https://pagerduty.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Incident response, on-call scheduling, and alerting API",
    "bestFor": "Teams already on PagerDuty or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "scheduling",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pagseguro",
    "name": "PagSeguro",
    "category": "payments",
    "website": "https://pagseguro.uol.com.br",
    "docs": "https://developers.pagseguro.uol.com.br/",
    "keyUrl": "https://pagseguro.uol.com.br",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Brazilian payments, PIX, boleto, and cards",
    "bestFor": "Teams already on PagBank or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pandadoc",
    "name": "PandaDoc",
    "category": "storage",
    "website": "https://pandadoc.com",
    "docs": "https://developers.pandadoc.com/",
    "keyUrl": "https://pandadoc.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Document generation, e-signature, and CPQ API",
    "bestFor": "Teams already on PandaDoc or shopping the storage & media category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "passage",
    "name": "Passage",
    "category": "auth",
    "website": "https://passage.id",
    "docs": "https://docs.passage.id/",
    "keyUrl": "https://passage.id",
    "pricing": "Freemium",
    "freeTier": "10k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 47,
    "docsScore": 50,
    "community": 45,
    "reliability": 52,
    "scalability": 52,
    "description": "Passkey authentication and passkey flex APIs",
    "bestFor": "Teams already on 1Password or shopping the authentication category; there is a free tier (10k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Go",
      "Python"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "passkeys-io",
    "name": "Passkeys.io",
    "category": "auth",
    "website": "https://passkeys.io",
    "docs": "https://passkeys.io/",
    "keyUrl": "https://passkeys.io",
    "pricing": "Free",
    "freeTier": "Free reference",
    "pricingNotes": "Free pricing; quoted limit: Free reference. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 25,
    "docsScore": 31,
    "community": 24,
    "reliability": 33,
    "scalability": 34,
    "description": "Reference passkey implementation and developer resources",
    "bestFor": "Teams already on Hanko or shopping the authentication category; there is a free tier (Free reference) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "payload-cms",
    "name": "Payload CMS",
    "category": "backend",
    "website": "https://payloadcms.com",
    "docs": "https://docs.payloadcms.com/",
    "keyUrl": "https://payloadcms.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "TypeScript-native headless CMS with local API",
    "bestFor": "Teams already on Payload or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "payoneer",
    "name": "Payoneer",
    "category": "payments",
    "website": "https://payoneer.com",
    "docs": "https://developers.payoneer.com/",
    "keyUrl": "https://payoneer.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Partner only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 47,
    "docsScore": 50,
    "community": 45,
    "reliability": 52,
    "scalability": 52,
    "description": "Cross-border payouts and mass payments",
    "bestFor": "Teams already on Payoneer or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "paystack",
    "name": "Paystack",
    "category": "payments",
    "website": "https://paystack.com",
    "docs": "https://paystack.com/docs",
    "keyUrl": "https://paystack.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "African payments, subscriptions, and transfers",
    "bestFor": "Teams already on Stripe or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments",
      "subscriptions"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "paytm-payments",
    "name": "Paytm Payments",
    "category": "payments",
    "website": "https://paytm.com",
    "docs": "https://developers.paytm.com/",
    "keyUrl": "https://paytm.com",
    "pricing": "Usage Based",
    "freeTier": "Staging free",
    "pricingNotes": "Usage-based pricing; quoted limit: Staging free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Indian wallet, UPI, and payment gateway APIs",
    "bestFor": "Teams already on Paytm or shopping the payments & billing category; there is a free tier (Staging free) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      "PHP",
      "Python",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "payu",
    "name": "PayU",
    "category": "payments",
    "website": "https://payu.com",
    "docs": "https://developers.payu.com/",
    "keyUrl": "https://payu.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Emerging-market payment gateway and checkout",
    "bestFor": "Teams already on Prosus or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pcloud",
    "name": "pCloud",
    "category": "storage",
    "website": "https://pcloud.com",
    "docs": "https://docs.pcloud.com/",
    "keyUrl": "https://pcloud.com",
    "pricing": "Freemium",
    "freeTier": "10GB free",
    "pricingNotes": "Freemium pricing; quoted limit: 10GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Cloud storage with public folder and file sharing API",
    "bestFor": "Teams already on pCloud or shopping the storage & media category; there is a free tier (10GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pdfshift",
    "name": "PDFShift",
    "category": "storage",
    "website": "https://pdfshift.io",
    "docs": "https://pdfshift.io/documentation",
    "keyUrl": "https://pdfshift.io",
    "pricing": "Freemium",
    "freeTier": "50 credits free",
    "pricingNotes": "Freemium pricing; quoted limit: 50 credits free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "HTML to PDF conversion API",
    "bestFor": "Teams already on PDFShift or shopping the storage & media category; there is a free tier (50 credits free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pendo",
    "name": "Pendo",
    "category": "observability",
    "website": "https://pendo.io",
    "docs": "https://engageapi.pendo.io/",
    "keyUrl": "https://pendo.io",
    "pricing": "Subscription",
    "freeTier": "Free plan available",
    "pricingNotes": "Paid pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Product analytics and in-app guides API",
    "bestFor": "Teams already on Pendo or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "permit-io",
    "name": "Permit.io",
    "category": "auth",
    "website": "https://permit.io",
    "docs": "https://permit.io/docs",
    "keyUrl": "https://permit.io",
    "pricing": "Freemium",
    "freeTier": "1k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Authorization-as-a-service with policy management",
    "bestFor": "Teams already on Permit.io or shopping the authentication category; there is a free tier (1k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      ".NET",
      "Java",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "perplexity-sonar",
    "name": "Perplexity Sonar",
    "category": "search",
    "website": "https://perplexity.ai",
    "docs": "https://docs.perplexity.ai/",
    "keyUrl": "https://perplexity.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Grounded answer engine with real-time web citations",
    "bestFor": "Teams already on Perplexity or shopping the search & vector category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "realtime",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "perspective-api",
    "name": "Perspective API",
    "category": "ai",
    "website": "https://perspectiveapi.com",
    "docs": "https://developers.perspectiveapi.com/",
    "keyUrl": "https://perspectiveapi.com",
    "pricing": "Free",
    "freeTier": "1 QPS default",
    "pricingNotes": "Free pricing; quoted limit: 1 QPS default. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Toxicity and comment quality scoring",
    "bestFor": "Teams already on Jigsaw or shopping the ai & machine learning category; there is a free tier (1 QPS default) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "moderation",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pgvector",
    "name": "pgvector",
    "category": "search",
    "website": "https://github.com",
    "docs": "https://github.com/pgvector/pgvector",
    "keyUrl": null,
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Postgres extension for vector similarity search",
    "bestFor": "Teams already on pgvector or shopping the search & vector category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Ruby",
      "Rust",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "sdklibrary",
      "none",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "phonepe",
    "name": "PhonePe",
    "category": "payments",
    "website": "https://phonepe.com",
    "docs": "https://developers.phonepe.com/",
    "keyUrl": "https://phonepe.com",
    "pricing": "Usage Based",
    "freeTier": "UAT free",
    "pricingNotes": "Usage-based pricing; quoted limit: UAT free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "UPI-first Indian payment gateway APIs",
    "bestFor": "Teams already on PhonePe or shopping the payments & billing category; there is a free tier (UAT free) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      "PHP",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "photoroom",
    "name": "Photoroom",
    "category": "storage",
    "website": "https://photoroom.com",
    "docs": "https://www.photoroom.com/api",
    "keyUrl": "https://photoroom.com",
    "pricing": "Subscription",
    "freeTier": "Trial credits",
    "pricingNotes": "Paid pricing; quoted limit: Trial credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Background removal and product image generation API",
    "bestFor": "Teams already on Photoroom or shopping the storage & media category; there is a free tier (Trial credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Swift"
    ],
    "install": null,
    "caps": [
      "image_generation",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pika",
    "name": "Pika",
    "category": "ai",
    "website": "https://pika.art",
    "docs": "https://pika-api.readme.io/",
    "keyUrl": "https://pika.art",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Generative video creation and effects API",
    "bestFor": "Teams already on Pika Labs or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pinata",
    "name": "Pinata",
    "category": "storage",
    "website": "https://pinata.cloud",
    "docs": "https://docs.pinata.cloud/",
    "keyUrl": "https://pinata.cloud",
    "pricing": "Freemium",
    "freeTier": "1GB free",
    "pricingNotes": "Freemium pricing; quoted limit: 1GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "IPFS pinning, file storage, and gateway API",
    "bestFor": "Teams already on Pinata or shopping the storage & media category; there is a free tier (1GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ping-identity-pingone",
    "name": "Ping Identity PingOne",
    "category": "auth",
    "website": "https://pingidentity.com",
    "docs": "https://apidocs.pingidentity.com/",
    "keyUrl": "https://pingidentity.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Plan dependent. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Cloud identity, MFA, and risk APIs",
    "bestFor": "Teams already on Ping Identity or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pingdom",
    "name": "Pingdom",
    "category": "observability",
    "website": "https://pingdom.com",
    "docs": "https://developers.pingdom.com/",
    "keyUrl": "https://pingdom.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Website uptime, page speed, and transaction monitoring",
    "bestFor": "Teams already on SolarWinds or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pipecat-cloud",
    "name": "Pipecat Cloud",
    "category": "media",
    "website": "https://pipecat.ai",
    "docs": "https://pipecat.ai/docs",
    "keyUrl": "https://pipecat.ai",
    "pricing": "Freemium",
    "freeTier": "Free credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Hosted deployment for real-time voice agent pipelines",
    "bestFor": "Teams already on Daily or shopping the voice & video category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "realtime",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "plaid",
    "name": "Plaid",
    "category": "payments",
    "website": "https://plaid.com",
    "docs": "https://plaid.com/docs",
    "keyUrl": "https://plaid.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 88,
    "docsScore": 87,
    "community": 84,
    "reliability": 87,
    "scalability": 84,
    "description": "Bank account linking, balances, transactions, and payments",
    "bestFor": "Teams already on Plaid or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "plaid-identity",
    "name": "Plaid Identity",
    "category": "auth",
    "website": "https://plaid.com",
    "docs": "https://plaid.com/docs",
    "keyUrl": "https://plaid.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Bank-verified identity and income data",
    "bestFor": "Teams already on Plaid or shopping the authentication category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "playht",
    "name": "PlayHT",
    "category": "ai",
    "website": "https://play.ht",
    "docs": "https://docs.play.ht/",
    "keyUrl": "https://play.ht",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Text-to-speech, voice cloning, and voice agents",
    "bestFor": "Teams already on PlayAI or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "text_to_speech",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "plivo",
    "name": "Plivo",
    "category": "messaging",
    "website": "https://plivo.com",
    "docs": "https://plivo.com/docs",
    "keyUrl": "https://plivo.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Programmable SMS, voice, and WhatsApp messaging",
    "bestFor": "Teams already on Plivo or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "plivo-voice",
    "name": "Plivo Voice",
    "category": "media",
    "website": "https://plivo.com",
    "docs": "https://plivo.com/docs/voice",
    "keyUrl": "https://plivo.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Programmable voice calls, IVR, and call recording",
    "bestFor": "Teams already on Plivo or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "podcast-index",
    "name": "Podcast Index",
    "category": "storage",
    "website": "https://podcastindex.org",
    "docs": "https://podcastindex-org.github.io/docs-api/",
    "keyUrl": "https://podcastindex.org",
    "pricing": "Free",
    "freeTier": "Free with key",
    "pricingNotes": "Free pricing; quoted limit: Free with key. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Open podcast directory and episode search API",
    "bestFor": "Teams already on Podcast Index or shopping the storage & media category; there is a free tier (Free with key) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Go"
    ],
    "install": null,
    "caps": [
      "search",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "portkey",
    "name": "Portkey",
    "category": "ai",
    "website": "https://portkey.ai",
    "docs": "https://docs.portkey.ai/",
    "keyUrl": "https://portkey.ai",
    "pricing": "Freemium",
    "freeTier": "10k requests/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "AI gateway with routing, caching, and observability",
    "bestFor": "Teams already on Portkey or shopping the ai & machine learning category; there is a free tier (10k requests/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "caching",
      "maps_location",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "postgraphile",
    "name": "PostGraphile",
    "category": "backend",
    "website": "https://graphile.org",
    "docs": "https://www.graphile.org/postgraphile/",
    "keyUrl": "https://graphile.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Auto-generated GraphQL API from a Postgres schema",
    "bestFor": "Teams already on Graphile or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "power-bi-rest-api",
    "name": "Power BI REST API",
    "category": "observability",
    "website": "https://microsoft.com",
    "docs": "https://learn.microsoft.com/rest/api/power-bi/",
    "keyUrl": "https://microsoft.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Embed reports and manage Power BI workspaces",
    "bestFor": "Teams already on Microsoft or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      ".NET",
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "prismic",
    "name": "Prismic",
    "category": "backend",
    "website": "https://prismic.io",
    "docs": "https://prismic.io/docs",
    "keyUrl": "https://prismic.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Headless page builder CMS with content API",
    "bestFor": "Teams already on Prismic or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "prometheus",
    "name": "Prometheus",
    "category": "observability",
    "website": "https://prometheus.io",
    "docs": "https://prometheus.io/docs",
    "keyUrl": "https://prometheus.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 84,
    "docsScore": 84,
    "community": 80,
    "reliability": 83,
    "scalability": 81,
    "description": "Open-source metrics collection with HTTP query API",
    "bestFor": "Teams already on CNCF or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Go",
      "Python",
      "JavaScript",
      "Java",
      "Rust"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "promptlayer",
    "name": "PromptLayer",
    "category": "ai",
    "website": "https://promptlayer.com",
    "docs": "https://docs.promptlayer.com/",
    "keyUrl": "https://promptlayer.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Prompt versioning, logging, and A/B testing",
    "bestFor": "Teams already on PromptLayer or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "logging"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "propelauth",
    "name": "PropelAuth",
    "category": "auth",
    "website": "https://propelauth.com",
    "docs": "https://propelauth.com/docs",
    "keyUrl": "https://propelauth.com",
    "pricing": "Freemium",
    "freeTier": "1k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "B2B auth with orgs, SSO, and hosted UI",
    "bestFor": "Teams already on PropelAuth or shopping the authentication category; there is a free tier (1k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Rust",
      "Go"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "prove",
    "name": "Prove",
    "category": "auth",
    "website": "https://prove.com",
    "docs": "https://developers.prove.com/",
    "keyUrl": "https://prove.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Phone-centric identity verification and pre-fill",
    "bestFor": "Teams already on Prove Identity or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pubnub",
    "name": "PubNub",
    "category": "messaging",
    "website": "https://pubnub.com",
    "docs": "https://pubnub.com/docs",
    "keyUrl": "https://pubnub.com",
    "pricing": "Freemium",
    "freeTier": "200 MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 200 MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Real-time pub/sub messaging and presence infrastructure",
    "bestFor": "Teams already on PubNub or shopping the email & messaging category; there is a free tier (200 MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "realtime",
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "pusher-beams",
    "name": "Pusher Beams",
    "category": "messaging",
    "website": "https://pusher.com",
    "docs": "https://pusher.com/docs/beams",
    "keyUrl": "https://pusher.com",
    "pricing": "Freemium",
    "freeTier": "1k subscribers free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k subscribers free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Transactional push notifications for web and mobile",
    "bestFor": "Teams already on Pusher or shopping the email & messaging category; there is a free tier (1k subscribers free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "push_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "qdrant-cloud",
    "name": "Qdrant Cloud",
    "category": "search",
    "website": "https://qdrant.tech",
    "docs": "https://qdrant.tech/documentation",
    "keyUrl": "https://qdrant.tech",
    "pricing": "Freemium",
    "freeTier": "1GB cluster free",
    "pricingNotes": "Freemium pricing; quoted limit: 1GB cluster free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "High-performance vector similarity search engine",
    "bestFor": "Teams already on Qdrant or shopping the search & vector category; there is a free tier (1GB cluster free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Rust",
      "Go",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "quaderno",
    "name": "Quaderno",
    "category": "payments",
    "website": "https://quaderno.io",
    "docs": "https://developers.quaderno.io/",
    "keyUrl": "https://quaderno.io",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 33,
    "docsScore": 38,
    "community": 31,
    "reliability": 40,
    "scalability": 40,
    "description": "Tax compliance and invoicing for digital businesses",
    "bestFor": "Teams already on Quaderno or shopping the payments & billing category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "questdb",
    "name": "QuestDB",
    "category": "backend",
    "website": "https://questdb.com",
    "docs": "https://questdb.com/docs",
    "keyUrl": "https://questdb.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "High-performance open-source time-series database",
    "bestFor": "Teams already on QuestDB or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java",
      ".NET",
      "Rust"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "quickbooks-online",
    "name": "QuickBooks Online",
    "category": "payments",
    "website": "https://intuit.com",
    "docs": "https://developers.intuit.com/",
    "keyUrl": "https://intuit.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "Accounting, invoicing, and bookkeeping API",
    "bestFor": "Teams already on Intuit or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ramp",
    "name": "Ramp",
    "category": "payments",
    "website": "https://ramp.com",
    "docs": "https://docs.ramp.com/",
    "keyUrl": "https://ramp.com",
    "pricing": "Free",
    "freeTier": "Free product",
    "pricingNotes": "Free pricing; quoted limit: Free product. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Corporate cards, spend management, and expense API",
    "bestFor": "Teams already on Ramp or shopping the payments & billing category; there is a free tier (Free product) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "rapyd",
    "name": "Rapyd",
    "category": "payments",
    "website": "https://rapyd.net",
    "docs": "https://rapyd.net/docs",
    "keyUrl": "https://rapyd.net",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 49,
    "docsScore": 52,
    "community": 47,
    "reliability": 54,
    "scalability": 53,
    "description": "Global fintech-as-a-service payments and payouts",
    "bestFor": "Teams already on Rapyd or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "raygun",
    "name": "Raygun",
    "category": "observability",
    "website": "https://raygun.com",
    "docs": "https://docs.raygun.com/",
    "keyUrl": "https://raygun.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Crash reporting, APM, and real user monitoring",
    "bestFor": "Teams already on Raygun or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby",
      "Swift"
    ],
    "install": null,
    "caps": [
      "error_monitoring"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "recall-ai",
    "name": "Recall.ai",
    "category": "media",
    "website": "https://recall.ai",
    "docs": "https://docs.recall.ai/",
    "keyUrl": "https://recall.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Meeting bot API for Zoom, Meet, and Teams recordings",
    "bestFor": "Teams already on Recall.ai or shopping the voice & video category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "recraft",
    "name": "Recraft",
    "category": "ai",
    "website": "https://recraft.ai",
    "docs": "https://www.recraft.ai/docs",
    "keyUrl": "https://recraft.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credits",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Vector and raster brand-consistent image generation",
    "bestFor": "Teams already on Recraft or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "recurly",
    "name": "Recurly",
    "category": "payments",
    "website": "https://recurly.com",
    "docs": "https://developers.recurly.com/",
    "keyUrl": "https://recurly.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 63,
    "docsScore": 65,
    "community": 60,
    "reliability": 66,
    "scalability": 64,
    "description": "Subscription management and recurring billing platform",
    "bestFor": "Teams already on Recurly or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "redis-cloud",
    "name": "Redis Cloud",
    "category": "backend",
    "website": "https://redis.io",
    "docs": "https://redis.io/docs",
    "keyUrl": "https://redis.io",
    "pricing": "Freemium",
    "freeTier": "30MB free tier",
    "pricingNotes": "Freemium pricing; quoted limit: 30MB free tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Managed Redis with modules, search, and vector",
    "bestFor": "Teams already on Redis or shopping the database & backend category; there is a free tier (30MB free tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "caching",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "redis-vector-search",
    "name": "Redis Vector Search",
    "category": "search",
    "website": "https://redis.io",
    "docs": "https://redis.io/docs/latest/develop/interact/search-and-query/",
    "keyUrl": "https://redis.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Vector similarity search inside Redis Stack",
    "bestFor": "Teams already on Redis or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "caching"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "redpanda-cloud",
    "name": "Redpanda Cloud",
    "category": "backend",
    "website": "https://redpanda.com",
    "docs": "https://redpanda.com/docs",
    "keyUrl": "https://redpanda.com",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Kafka-compatible streaming without ZooKeeper",
    "bestFor": "Teams already on Redpanda Data or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Go",
      "Java",
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "reka-ai",
    "name": "Reka AI",
    "category": "ai",
    "website": "https://reka.ai",
    "docs": "https://docs.reka.ai/",
    "keyUrl": "https://reka.ai",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Multimodal frontier models for text, image, and video",
    "bestFor": "Teams already on Reka or shopping the ai & machine learning category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "relevance-ai",
    "name": "Relevance AI",
    "category": "search",
    "website": "https://relevanceai.com",
    "docs": "https://docs.relevanceai.com/",
    "keyUrl": "https://relevanceai.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Vector search, agents, and workflow platform",
    "bestFor": "Teams already on Relevance AI or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "remove-bg",
    "name": "remove.bg",
    "category": "storage",
    "website": "https://remove.bg",
    "docs": "https://remove.bg/api",
    "keyUrl": "https://remove.bg",
    "pricing": "Freemium",
    "freeTier": "50 previews/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 50 previews/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Automatic background removal for images",
    "bestFor": "Teams already on Canva or shopping the storage & media category; there is a free tier (50 previews/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "resemble-ai",
    "name": "Resemble AI",
    "category": "ai",
    "website": "https://resemble.ai",
    "docs": "https://docs.resemble.ai/",
    "keyUrl": "https://resemble.ai",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Voice cloning, TTS, and deepfake detection APIs",
    "bestFor": "Teams already on Resemble AI or shopping the ai & machine learning category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "text_to_speech",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "restream",
    "name": "Restream",
    "category": "media",
    "website": "https://restream.io",
    "docs": "https://developers.restream.io/",
    "keyUrl": "https://restream.io",
    "pricing": "Subscription",
    "freeTier": "Free plan limited",
    "pricingNotes": "Paid pricing; quoted limit: Free plan limited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Multistream to 30+ platforms via API",
    "bestFor": "Teams already on Restream or shopping the voice & video category; there is a free tier (Free plan limited) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "retell-ai",
    "name": "Retell AI",
    "category": "media",
    "website": "https://retellai.com",
    "docs": "https://docs.retellai.com/",
    "keyUrl": "https://retellai.com",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Build, test, and deploy production voice agents",
    "bestFor": "Teams already on Retell AI or shopping the voice & video category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "hosting",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "rev-ai",
    "name": "Rev AI",
    "category": "ai",
    "website": "https://rev.ai",
    "docs": "https://docs.rev.ai/",
    "keyUrl": "https://rev.ai",
    "pricing": "Usage Based",
    "freeTier": "Free trial minutes",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial minutes. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Speech-to-text and human transcription APIs",
    "bestFor": "Teams already on Rev or shopping the ai & machine learning category; there is a free tier (Free trial minutes) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "speech_to_text"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ringcentral",
    "name": "RingCentral",
    "category": "media",
    "website": "https://ringcentral.com",
    "docs": "https://developers.ringcentral.com/",
    "keyUrl": "https://ringcentral.com",
    "pricing": "Subscription",
    "freeTier": "Free sandbox",
    "pricingNotes": "Paid pricing; quoted limit: Free sandbox. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Cloud phone, SMS, meetings, and fax APIs",
    "bestFor": "Teams already on RingCentral or shopping the voice & video category; there is a free tier (Free sandbox) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling",
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "risingwave",
    "name": "RisingWave",
    "category": "backend",
    "website": "https://risingwave.com",
    "docs": "https://docs.risingwave.com/",
    "keyUrl": "https://risingwave.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Streaming database with Postgres-compatible SQL",
    "bestFor": "Teams already on RisingWave or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "database",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "roboflow",
    "name": "Roboflow",
    "category": "ai",
    "website": "https://roboflow.com",
    "docs": "https://docs.roboflow.com/",
    "keyUrl": "https://roboflow.com",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Computer vision dataset, training, and inference API",
    "bestFor": "Teams already on Roboflow or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "rocket-chat",
    "name": "Rocket.Chat",
    "category": "messaging",
    "website": "https://rocket.chat",
    "docs": "https://developers.rocket.chat/",
    "keyUrl": "https://rocket.chat",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Open-source communications platform REST and realtime API",
    "bestFor": "Teams already on Rocket.Chat or shopping the email & messaging category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "PHP"
    ],
    "install": null,
    "caps": [
      "realtime",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "rollbar",
    "name": "Rollbar",
    "category": "observability",
    "website": "https://rollbar.com",
    "docs": "https://rollbar.com/docs",
    "keyUrl": "https://rollbar.com",
    "pricing": "Freemium",
    "freeTier": "5k events/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k events/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Real-time error monitoring and deploy tracking API",
    "bestFor": "Teams already on Rollbar or shopping the analytics & monitoring category; there is a free tier (5k events/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "error_monitoring",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "rossum",
    "name": "Rossum",
    "category": "ai",
    "website": "https://rossum.ai",
    "docs": "https://elis.rossum.ai/api/docs/",
    "keyUrl": "https://rossum.ai",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "AI document processing for transactional documents",
    "bestFor": "Teams already on Rossum or shopping the ai & machine learning category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "rudderstack",
    "name": "RudderStack",
    "category": "observability",
    "website": "https://rudderstack.com",
    "docs": "https://rudderstack.com/docs",
    "keyUrl": "https://rudderstack.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Warehouse-native open-source customer data pipeline",
    "bestFor": "Teams already on RudderStack or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "runpod",
    "name": "RunPod",
    "category": "ai",
    "website": "https://runpod.io",
    "docs": "https://docs.runpod.io/",
    "keyUrl": "https://runpod.io",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per second. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "GPU cloud with serverless endpoints for AI inference",
    "bestFor": "Teams already on RunPod or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "runway",
    "name": "Runway",
    "category": "ai",
    "website": "https://runwayml.com",
    "docs": "https://docs.runwayml.com/",
    "keyUrl": "https://runwayml.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Gen video generation and editing API",
    "bestFor": "Teams already on Runway or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "salt-edge",
    "name": "Salt Edge",
    "category": "payments",
    "website": "https://saltedge.com",
    "docs": "https://saltedge.com/docs",
    "keyUrl": "https://saltedge.com",
    "pricing": "Freemium",
    "freeTier": "Test bank free",
    "pricingNotes": "Freemium pricing; quoted limit: Test bank free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 39,
    "docsScore": 43,
    "community": 37,
    "reliability": 45,
    "scalability": 45,
    "description": "Open banking aggregation across 5000+ banks",
    "bestFor": "Teams already on Salt Edge or shopping the payments & billing category; there is a free tier (Test bank free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sambanova-cloud",
    "name": "SambaNova Cloud",
    "category": "ai",
    "website": "https://sambanova.ai",
    "docs": "https://docs.sambanova.ai/",
    "keyUrl": "https://sambanova.ai",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "High-throughput inference for open-weight models",
    "bestFor": "Teams already on SambaNova or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sanity",
    "name": "Sanity",
    "category": "backend",
    "website": "https://sanity.io",
    "docs": "https://sanity.io/docs",
    "keyUrl": "https://sanity.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Structured content platform with GROQ query API",
    "bestFor": "Teams already on Sanity or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "scalekit",
    "name": "Scalekit",
    "category": "auth",
    "website": "https://scalekit.com",
    "docs": "https://docs.scalekit.com/",
    "keyUrl": "https://scalekit.com",
    "pricing": "Freemium",
    "freeTier": "Free dev tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Enterprise SSO, SCIM, and auth for AI agents",
    "bestFor": "Teams already on Scalekit or shopping the authentication category; there is a free tier (Free dev tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "auth",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "scaleway-object-storage",
    "name": "Scaleway Object Storage",
    "category": "storage",
    "website": "https://scaleway.com",
    "docs": "https://developers.scaleway.com/",
    "keyUrl": "https://scaleway.com",
    "pricing": "Usage Based",
    "freeTier": "75GB free",
    "pricingNotes": "Usage-based pricing; quoted limit: 75GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "European S3-compatible storage and Glacier tier",
    "bestFor": "Teams already on Scaleway or shopping the storage & media category; there is a free tier (75GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "schematic",
    "name": "Schematic",
    "category": "payments",
    "website": "https://schematichq.com",
    "docs": "https://docs.schematichq.com/",
    "keyUrl": "https://schematichq.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 27,
    "docsScore": 32,
    "community": 26,
    "reliability": 35,
    "scalability": 36,
    "description": "Feature entitlements and usage-based packaging",
    "bestFor": "Teams already on Schematic or shopping the payments & billing category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "scrapingbee",
    "name": "ScrapingBee",
    "category": "search",
    "website": "https://scrapingbee.com",
    "docs": "https://scrapingbee.com/documentation",
    "keyUrl": "https://scrapingbee.com",
    "pricing": "Freemium",
    "freeTier": "1000 free credits",
    "pricingNotes": "Freemium pricing; quoted limit: 1000 free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Headless browser web scraping with proxy rotation",
    "bestFor": "Teams already on ScrapingBee or shopping the search & vector category; there is a free tier (1000 free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Ruby",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "web_scraping",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "segment",
    "name": "Segment",
    "category": "observability",
    "website": "https://segment.com",
    "docs": "https://segment.com/docs",
    "keyUrl": "https://app.segment.com",
    "pricing": "Freemium",
    "freeTier": "1k MTU free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k MTU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 78,
    "docsScore": 78,
    "community": 74,
    "reliability": 78,
    "scalability": 76,
    "description": "Customer data platform for event collection and routing",
    "bestFor": "Teams already on Twilio or shopping the analytics & monitoring category; there is a free tier (1k MTU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "maps_location",
      "crm",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "segmind",
    "name": "Segmind",
    "category": "ai",
    "website": "https://segmind.com",
    "docs": "https://docs.segmind.com/",
    "keyUrl": "https://segmind.com",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Serverless generative model APIs and pixelflows",
    "bestFor": "Teams already on Segmind or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "hosting",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sematext",
    "name": "Sematext",
    "category": "observability",
    "website": "https://sematext.com",
    "docs": "https://sematext.com/docs",
    "keyUrl": "https://sematext.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Infrastructure, log, and synthetic monitoring APIs",
    "bestFor": "Teams already on Sematext or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "logging"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sematext-site-search",
    "name": "Sematext Site Search",
    "category": "search",
    "website": "https://sematext.com",
    "docs": "https://sematext.com/docs",
    "keyUrl": "https://sematext.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 18,
    "docsScore": 24,
    "community": 17,
    "reliability": 27,
    "scalability": 28,
    "description": "Hosted site search and analytics API",
    "bestFor": "Teams already on Sematext or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "search",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sendbird",
    "name": "Sendbird",
    "category": "messaging",
    "website": "https://sendbird.com",
    "docs": "https://docs.sendbird.com/",
    "keyUrl": "https://sendbird.com",
    "pricing": "Freemium",
    "freeTier": "Free dev plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Chat, voice, video, and AI agent messaging SDKs",
    "bestFor": "Teams already on Sendbird or shopping the email & messaging category; there is a free tier (Free dev plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      "Swift",
      "Kotlin",
      ".NET",
      "Dart"
    ],
    "install": null,
    "caps": [
      "llm",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "seon",
    "name": "SEON",
    "category": "auth",
    "website": "https://seon.io",
    "docs": "https://docs.seon.io/",
    "keyUrl": "https://seon.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Fraud prevention with device and digital footprint data",
    "bestFor": "Teams already on SEON or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "serpapi",
    "name": "SerpApi",
    "category": "search",
    "website": "https://serpapi.com",
    "docs": "https://serpapi.com/search-api",
    "keyUrl": "https://serpapi.com",
    "pricing": "Freemium",
    "freeTier": "100 searches/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 searches/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Structured scraping of Google and other SERPs",
    "bestFor": "Teams already on SerpApi or shopping the search & vector category; there is a free tier (100 searches/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Ruby",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "web_scraping",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "serper",
    "name": "Serper",
    "category": "search",
    "website": "https://serper.dev",
    "docs": "https://serper.dev/playground",
    "keyUrl": "https://serper.dev",
    "pricing": "Freemium",
    "freeTier": "2500 free queries",
    "pricingNotes": "Freemium pricing; quoted limit: 2500 free queries. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Fast, low-cost Google Search results API",
    "bestFor": "Teams already on Serper or shopping the search & vector category; there is a free tier (2500 free queries) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sezzle",
    "name": "Sezzle",
    "category": "payments",
    "website": "https://sezzle.com",
    "docs": "https://developers.sezzle.com/",
    "keyUrl": "https://sezzle.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Interest-free installment payment API",
    "bestFor": "Teams already on Sezzle or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "shortpixel",
    "name": "ShortPixel",
    "category": "storage",
    "website": "https://shortpixel.com",
    "docs": "https://shortpixel.com/api-docs",
    "keyUrl": "https://shortpixel.com",
    "pricing": "Freemium",
    "freeTier": "100 credits/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 credits/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Image and PDF compression and CDN API",
    "bestFor": "Teams already on ShortPixel or shopping the storage & media category; there is a free tier (100 credits/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "cdn",
      "pdf_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "shufti-pro",
    "name": "Shufti Pro",
    "category": "auth",
    "website": "https://shuftipro.com",
    "docs": "https://shuftipro.com/api-documentation",
    "keyUrl": "https://shuftipro.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 45,
    "docsScore": 49,
    "community": 43,
    "reliability": 50,
    "scalability": 50,
    "description": "KYC, AML, and OCR-based identity verification",
    "bestFor": "Teams already on Shufti or shopping the authentication category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sift",
    "name": "Sift",
    "category": "auth",
    "website": "https://sift.com",
    "docs": "https://developers.sift.com/",
    "keyUrl": "https://sift.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Digital trust and safety fraud prevention APIs",
    "bestFor": "Teams already on Sift or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "Java",
      "PHP",
      "Ruby",
      ".NET",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sightengine",
    "name": "Sightengine",
    "category": "ai",
    "website": "https://sightengine.com",
    "docs": "https://sightengine.com/docs",
    "keyUrl": "https://sightengine.com",
    "pricing": "Freemium",
    "freeTier": "2k operations/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 2k operations/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Image, video, and text moderation API",
    "bestFor": "Teams already on Sightengine or shopping the ai & machine learning category; there is a free tier (2k operations/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "moderation",
      "image_generation"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "signalwire",
    "name": "SignalWire",
    "category": "media",
    "website": "https://signalwire.com",
    "docs": "https://docs.signalwire.com/",
    "keyUrl": "https://signalwire.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Programmable voice, video, messaging, and AI agents",
    "bestFor": "Teams already on SignalWire or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "llm",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "signicat",
    "name": "Signicat",
    "category": "auth",
    "website": "https://signicat.com",
    "docs": "https://docs.signicat.com/",
    "keyUrl": "https://signicat.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Plan dependent. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 43,
    "docsScore": 47,
    "community": 41,
    "reliability": 49,
    "scalability": 48,
    "description": "European digital identity and e-signing platform",
    "bestFor": "Teams already on Signicat or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "signoz",
    "name": "SigNoz",
    "category": "observability",
    "website": "https://signoz.io",
    "docs": "https://signoz.io/docs",
    "keyUrl": "https://signoz.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Open-source OpenTelemetry-native APM and logs",
    "bestFor": "Teams already on SigNoz or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "error_monitoring"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "simple-analytics",
    "name": "Simple Analytics",
    "category": "observability",
    "website": "https://simpleanalytics.com",
    "docs": "https://simpleanalytics.com/docs",
    "keyUrl": "https://simpleanalytics.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Privacy-first website analytics with export API",
    "bestFor": "Teams already on Simple Analytics or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sinch-sms",
    "name": "Sinch SMS",
    "category": "messaging",
    "website": "https://sinch.com",
    "docs": "https://sinch.com/docs",
    "keyUrl": "https://sinch.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Global SMS delivery with two-way messaging",
    "bestFor": "Teams already on Sinch or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sinch-verification",
    "name": "Sinch Verification",
    "category": "auth",
    "website": "https://sinch.com",
    "docs": "https://sinch.com/docs",
    "keyUrl": "https://sinch.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per use. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "SMS, flash call, and callout OTP verification",
    "bestFor": "Teams already on Sinch or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "sms",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sinch-voice",
    "name": "Sinch Voice",
    "category": "media",
    "website": "https://sinch.com",
    "docs": "https://sinch.com/docs/voice",
    "keyUrl": "https://sinch.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Programmable voice calling and SIP trunking APIs",
    "bestFor": "Teams already on Sinch or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "singlestore",
    "name": "SingleStore",
    "category": "backend",
    "website": "https://singlestore.com",
    "docs": "https://docs.singlestore.com/",
    "keyUrl": "https://singlestore.com",
    "pricing": "Freemium",
    "freeTier": "Free shared tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free shared tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Real-time distributed SQL for transactions and analytics",
    "bestFor": "Teams already on SingleStore or shopping the database & backend category; there is a free tier (Free shared tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments",
      "realtime",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sirv",
    "name": "Sirv",
    "category": "storage",
    "website": "https://sirv.com",
    "docs": "https://sirv.com/help/articles/sirv-rest-api/",
    "keyUrl": "https://sirv.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Image CDN with 360 spin and dynamic imaging",
    "bestFor": "Teams already on Sirv or shopping the storage & media category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Python"
    ],
    "install": null,
    "caps": [
      "cdn"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "site24x7",
    "name": "Site24x7",
    "category": "observability",
    "website": "https://site24x7.com",
    "docs": "https://www.site24x7.com/help/api/",
    "keyUrl": "https://site24x7.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 40,
    "docsScore": 44,
    "community": 38,
    "reliability": 46,
    "scalability": 46,
    "description": "Full-stack monitoring for websites, servers, and cloud",
    "bestFor": "Teams already on Zoho or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "slack-web-api",
    "name": "Slack Web API",
    "category": "messaging",
    "website": "https://slack.com",
    "docs": "https://api.slack.com/",
    "keyUrl": "https://slack.com",
    "pricing": "Freemium",
    "freeTier": "Tiered rate limits",
    "pricingNotes": "Freemium pricing; quoted limit: Tiered rate limits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 94,
    "docsScore": 93,
    "community": 89,
    "reliability": 92,
    "scalability": 89,
    "description": "Post messages, manage channels, and build Slack apps",
    "bestFor": "Teams already on Salesforce or shopping the email & messaging category; there is a free tier (Tiered rate limits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "smtp2go",
    "name": "SMTP2GO",
    "category": "messaging",
    "website": "https://smtp2go.com",
    "docs": "https://developers.smtp2go.com/",
    "keyUrl": "https://smtp2go.com",
    "pricing": "Freemium",
    "freeTier": "1k emails/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k emails/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Reliable SMTP relay and email sending API",
    "bestFor": "Teams already on SMTP2GO or shopping the email & messaging category; there is a free tier (1k emails/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "snowflake",
    "name": "Snowflake",
    "category": "backend",
    "website": "https://snowflake.com",
    "docs": "https://docs.snowflake.com/",
    "keyUrl": "https://snowflake.com",
    "pricing": "Usage Based",
    "freeTier": "$400 trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: $400 trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 82,
    "docsScore": 82,
    "community": 78,
    "reliability": 82,
    "scalability": 80,
    "description": "Cloud data warehouse with SQL REST API",
    "bestFor": "Teams already on Snowflake or shopping the database & backend category; there is a free tier ($400 trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "snowplow",
    "name": "Snowplow",
    "category": "observability",
    "website": "https://snowplow.io",
    "docs": "https://docs.snowplow.io/",
    "keyUrl": "https://snowplow.io",
    "pricing": "Open Source",
    "freeTier": "Community edition free",
    "pricingNotes": "Open Source pricing; quoted limit: Community edition free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Behavioral data pipeline with full event ownership",
    "bestFor": "Teams already on Snowplow or shopping the analytics & monitoring category; there is a free tier (Community edition free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "socure",
    "name": "Socure",
    "category": "auth",
    "website": "https://socure.com",
    "docs": "https://developers.socure.com/",
    "keyUrl": "https://socure.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Predictive identity fraud and KYC decisioning",
    "bestFor": "Teams already on Socure or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "soundcloud-api",
    "name": "SoundCloud API",
    "category": "storage",
    "website": "https://soundcloud.com",
    "docs": "https://developers.soundcloud.com/",
    "keyUrl": "https://soundcloud.com",
    "pricing": "Freemium",
    "freeTier": "Approval required",
    "pricingNotes": "Freemium pricing; quoted limit: Approval required. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Track upload, search, and playlist management",
    "bestFor": "Teams already on SoundCloud or shopping the storage & media category; there is a free tier (Approval required) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "file_upload",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sparkpost",
    "name": "SparkPost",
    "category": "messaging",
    "website": "https://sparkpost.com",
    "docs": "https://developers.sparkpost.com/",
    "keyUrl": "https://sparkpost.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Enterprise email delivery and analytics API",
    "bestFor": "Teams already on MessageBird or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "speechify",
    "name": "Speechify",
    "category": "ai",
    "website": "https://speechify.com",
    "docs": "https://docs.sws.speechify.com/",
    "keyUrl": "https://speechify.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Text-to-speech API with natural celebrity voices",
    "bestFor": "Teams already on Speechify or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "speechmatics",
    "name": "Speechmatics",
    "category": "ai",
    "website": "https://speechmatics.com",
    "docs": "https://docs.speechmatics.com/",
    "keyUrl": "https://speechmatics.com",
    "pricing": "Usage Based",
    "freeTier": "8 hrs/mo free",
    "pricingNotes": "Usage-based pricing; quoted limit: 8 hrs/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Multilingual real-time and batch transcription",
    "bestFor": "Teams already on Speechmatics or shopping the ai & machine learning category; there is a free tier (8 hrs/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      ".NET"
    ],
    "install": null,
    "caps": [
      "speech_to_text",
      "realtime"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "speedcurve",
    "name": "SpeedCurve",
    "category": "observability",
    "website": "https://speedcurve.com",
    "docs": "https://support.speedcurve.com/docs/api",
    "keyUrl": "https://speedcurve.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Web performance monitoring and RUM API",
    "bestFor": "Teams already on SpeedCurve or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "error_monitoring",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "split",
    "name": "Split",
    "category": "observability",
    "website": "https://split.io",
    "docs": "https://docs.split.io/",
    "keyUrl": "https://split.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Feature delivery and experimentation platform API",
    "bestFor": "Teams already on Harness or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "ab_testing",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "splunk",
    "name": "Splunk",
    "category": "observability",
    "website": "https://splunk.com",
    "docs": "https://developers.splunk.com/",
    "keyUrl": "https://splunk.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Enterprise log analytics and SIEM REST API",
    "bestFor": "Teams already on Cisco or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET",
      "Go"
    ],
    "install": null,
    "caps": [
      "logging",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "spotify-web-api",
    "name": "Spotify Web API",
    "category": "storage",
    "website": "https://spotify.com",
    "docs": "https://developers.spotify.com/",
    "keyUrl": "https://spotify.com",
    "pricing": "Free",
    "freeTier": "Rate limited rolling 30s",
    "pricingNotes": "Free pricing; quoted limit: Rate limited rolling 30s. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 88,
    "docsScore": 87,
    "community": 84,
    "reliability": 87,
    "scalability": 84,
    "description": "Music catalog, playlists, and playback control",
    "bestFor": "Teams already on Spotify or shopping the storage & media category; there is a free tier (Rate limited rolling 30s) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "Swift"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "square",
    "name": "Square",
    "category": "payments",
    "website": "https://squareup.com",
    "docs": "https://developers.squareup.com/",
    "keyUrl": "https://squareup.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 84,
    "docsScore": 84,
    "community": 80,
    "reliability": 83,
    "scalability": 81,
    "description": "Payments, POS, catalog, orders, and inventory APIs",
    "bestFor": "Teams already on Block or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "starrocks",
    "name": "StarRocks",
    "category": "backend",
    "website": "https://starrocks.io",
    "docs": "https://starrocks.io/docs",
    "keyUrl": "https://starrocks.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "High-performance analytical database with MPP engine",
    "bestFor": "Teams already on CelerData or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "Python",
      "Java",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "statsig",
    "name": "Statsig",
    "category": "observability",
    "website": "https://statsig.com",
    "docs": "https://statsig.com/docs",
    "keyUrl": "https://statsig.com",
    "pricing": "Freemium",
    "freeTier": "Generous free tier",
    "pricingNotes": "Freemium pricing; quoted limit: Generous free tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Feature flags, experimentation, and product analytics",
    "bestFor": "Teams already on OpenAI or shopping the analytics & monitoring category; there is a free tier (Generous free tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin",
      "Rust"
    ],
    "install": null,
    "caps": [
      "feature_flags",
      "ab_testing"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "statuscake",
    "name": "StatusCake",
    "category": "observability",
    "website": "https://statuscake.com",
    "docs": "https://developers.statuscake.com/",
    "keyUrl": "https://statuscake.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Uptime, page speed, SSL, and domain monitoring",
    "bestFor": "Teams already on StatusCake or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Go"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "statuspage",
    "name": "Statuspage",
    "category": "observability",
    "website": "https://atlassian.com",
    "docs": "https://developers.atlassian.com/",
    "keyUrl": "https://atlassian.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Public status pages, incidents, and subscriber API",
    "bestFor": "Teams already on Atlassian or shopping the analytics & monitoring category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "Java"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "stigg",
    "name": "Stigg",
    "category": "payments",
    "website": "https://stigg.io",
    "docs": "https://docs.stigg.io/",
    "keyUrl": "https://stigg.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 31,
    "docsScore": 36,
    "community": 29,
    "reliability": 38,
    "scalability": 39,
    "description": "Pricing, packaging, and entitlement management",
    "bestFor": "Teams already on Stigg or shopping the payments & billing category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "storj",
    "name": "Storj",
    "category": "storage",
    "website": "https://storj.io",
    "docs": "https://docs.storj.io/",
    "keyUrl": "https://storj.io",
    "pricing": "Usage Based",
    "freeTier": "25GB free",
    "pricingNotes": "Usage-based pricing; quoted limit: 25GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 41,
    "docsScore": 45,
    "community": 39,
    "reliability": 47,
    "scalability": 47,
    "description": "Decentralized S3-compatible distributed cloud storage",
    "bestFor": "Teams already on Storj or shopping the storage & media category; there is a free tier (25GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "storyblok",
    "name": "Storyblok",
    "category": "backend",
    "website": "https://storyblok.com",
    "docs": "https://docs.storyblok.com/",
    "keyUrl": "https://storyblok.com",
    "pricing": "Freemium",
    "freeTier": "Free community plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free community plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Visual headless CMS with content delivery API",
    "bestFor": "Teams already on Storyblok or shopping the database & backend category; there is a free tier (Free community plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET",
      "Swift"
    ],
    "install": null,
    "caps": [
      "cdn",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "strapi",
    "name": "Strapi",
    "category": "backend",
    "website": "https://strapi.io",
    "docs": "https://strapi.io/docs",
    "keyUrl": "https://strapi.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Open-source Node.js headless CMS with REST and GraphQL",
    "bestFor": "Teams already on Strapi or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "stripe-connect",
    "name": "Stripe Connect",
    "category": "payments",
    "website": "https://stripe.com",
    "docs": "https://stripe.com/docs/connect",
    "keyUrl": "https://dashboard.stripe.com/apikeys",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 86,
    "docsScore": 85,
    "community": 82,
    "reliability": 85,
    "scalability": 83,
    "description": "Marketplace and platform payments with split payouts",
    "bestFor": "Teams already on Stripe or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "stripe-tax",
    "name": "Stripe Tax",
    "category": "payments",
    "website": "https://stripe.com",
    "docs": "https://stripe.com/docs/tax",
    "keyUrl": "https://dashboard.stripe.com/apikeys",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: 0.5% per transaction. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Automatic sales tax, VAT, and GST on Stripe payments",
    "bestFor": "Teams already on Stripe or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "styra-das",
    "name": "Styra DAS",
    "category": "auth",
    "website": "https://styra.com",
    "docs": "https://docs.styra.com/",
    "keyUrl": "https://styra.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 47,
    "docsScore": 50,
    "community": 45,
    "reliability": 52,
    "scalability": 52,
    "description": "OPA policy management and authorization control plane",
    "bestFor": "Teams already on Styra or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "stytch",
    "name": "Stytch",
    "category": "auth",
    "website": "https://stytch.com",
    "docs": "https://stytch.com/docs",
    "keyUrl": "https://stytch.com",
    "pricing": "Freemium",
    "freeTier": "5k MAU free",
    "pricingNotes": "Freemium pricing; quoted limit: 5k MAU free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Passwordless, passkeys, and B2B SaaS auth APIs",
    "bestFor": "Teams already on Stytch or shopping the authentication category; there is a free tier (5k MAU free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Java",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sumo-logic",
    "name": "Sumo Logic",
    "category": "observability",
    "website": "https://sumologic.com",
    "docs": "https://help.sumologic.com/docs/api/",
    "keyUrl": "https://sumologic.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Cloud log analytics and security monitoring APIs",
    "bestFor": "Teams already on Sumo Logic or shopping the analytics & monitoring category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "logging",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "sumsub",
    "name": "Sumsub",
    "category": "auth",
    "website": "https://sumsub.com",
    "docs": "https://developers.sumsub.com/",
    "keyUrl": "https://sumsub.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 61,
    "docsScore": 63,
    "community": 58,
    "reliability": 64,
    "scalability": 63,
    "description": "KYC, KYB, AML, and transaction monitoring APIs",
    "bestFor": "Teams already on Sumsub or shopping the authentication category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "payments",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "supertokens",
    "name": "SuperTokens",
    "category": "auth",
    "website": "https://supertokens.com",
    "docs": "https://supertokens.com/docs",
    "keyUrl": "https://supertokens.com",
    "pricing": "Freemium",
    "freeTier": "5k MAU free managed",
    "pricingNotes": "Freemium pricing; quoted limit: 5k MAU free managed. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 65,
    "docsScore": 67,
    "community": 62,
    "reliability": 67,
    "scalability": 66,
    "description": "Open-source auth with session management and social login",
    "bestFor": "Teams already on SuperTokens or shopping the authentication category; there is a free tier (5k MAU free managed) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "svix",
    "name": "Svix",
    "category": "backend",
    "website": "https://svix.com",
    "docs": "https://docs.svix.com/",
    "keyUrl": "https://svix.com",
    "pricing": "Freemium",
    "freeTier": "50k messages/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 50k messages/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Webhooks-as-a-service with retries and observability",
    "bestFor": "Teams already on Svix or shopping the database & backend category; there is a free tier (50k messages/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust",
      "Java",
      "Ruby",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "symbl-ai",
    "name": "Symbl.ai",
    "category": "ai",
    "website": "https://symbl.ai",
    "docs": "https://docs.symbl.ai/",
    "keyUrl": "https://symbl.ai",
    "pricing": "Freemium",
    "freeTier": "Free credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Conversation intelligence for speech and text",
    "bestFor": "Teams already on Symbl.ai or shopping the ai & machine learning category; there is a free tier (Free credits) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "synthesia",
    "name": "Synthesia",
    "category": "ai",
    "website": "https://synthesia.io",
    "docs": "https://docs.synthesia.io/",
    "keyUrl": "https://synthesia.io",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Paid plans only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "AI avatar video generation from text",
    "bestFor": "Teams already on Synthesia or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "synthflow",
    "name": "Synthflow",
    "category": "media",
    "website": "https://synthflow.ai",
    "docs": "https://docs.synthflow.ai/",
    "keyUrl": "https://synthflow.ai",
    "pricing": "Usage Based",
    "freeTier": "Free trial minutes",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial minutes. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "No-code AI voice assistants with API access",
    "bestFor": "Teams already on Synthflow or shopping the voice & video category; there is a free tier (Free trial minutes) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tableau",
    "name": "Tableau",
    "category": "observability",
    "website": "https://tableau.com",
    "docs": "https://developers.tableau.com/",
    "keyUrl": "https://tableau.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "BI platform REST API for content and data management",
    "bestFor": "Teams already on Salesforce or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "talkdesk",
    "name": "Talkdesk",
    "category": "media",
    "website": "https://talkdesk.com",
    "docs": "https://developers.talkdesk.com/",
    "keyUrl": "https://talkdesk.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Cloud contact center platform APIs",
    "bestFor": "Teams already on Talkdesk or shopping the voice & video category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "talkjs",
    "name": "TalkJS",
    "category": "messaging",
    "website": "https://talkjs.com",
    "docs": "https://talkjs.com/docs",
    "keyUrl": "https://talkjs.com",
    "pricing": "Freemium",
    "freeTier": "Free dev tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free dev tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Prebuilt chat UI and messaging API for marketplaces",
    "bestFor": "Teams already on TalkJS or shopping the email & messaging category; there is a free tier (Free dev tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tavily",
    "name": "Tavily",
    "category": "search",
    "website": "https://tavily.com",
    "docs": "https://docs.tavily.com/",
    "keyUrl": "https://tavily.com",
    "pricing": "Freemium",
    "freeTier": "1k credits/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 1k credits/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Search API optimized for LLM agents and RAG",
    "bestFor": "Teams already on Tavily or shopping the search & vector category; there is a free tier (1k credits/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "llm",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "taxjar",
    "name": "TaxJar",
    "category": "payments",
    "website": "https://taxjar.com",
    "docs": "https://developers.taxjar.com/",
    "keyUrl": "https://taxjar.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Sales tax calculation, nexus tracking, and filing",
    "bestFor": "Teams already on Stripe or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "telegram-bot-api",
    "name": "Telegram Bot API",
    "category": "messaging",
    "website": "https://telegram.org",
    "docs": "https://core.telegram.org/bots/api",
    "keyUrl": "https://telegram.org",
    "pricing": "Free",
    "freeTier": "30 msgs/s",
    "pricingNotes": "Free pricing; quoted limit: 30 msgs/s. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 88,
    "docsScore": 87,
    "community": 84,
    "reliability": 87,
    "scalability": 84,
    "description": "Build bots that send and receive Telegram messages",
    "bestFor": "Teams already on Telegram or shopping the email & messaging category; there is a free tier (30 msgs/s) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "telesign",
    "name": "Telesign",
    "category": "auth",
    "website": "https://telesign.com",
    "docs": "https://developers.telesign.com/",
    "keyUrl": "https://telesign.com",
    "pricing": "Subscription",
    "freeTier": "Trial credit",
    "pricingNotes": "Paid pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Phone number verification, scoring, and intelligence",
    "bestFor": "Teams already on Telesign or shopping the authentication category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "Python",
      "Java",
      "PHP",
      "Ruby",
      ".NET",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "pdf_generation",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "teller",
    "name": "Teller",
    "category": "payments",
    "website": "https://teller.io",
    "docs": "https://teller.io/docs",
    "keyUrl": "https://teller.io",
    "pricing": "Freemium",
    "freeTier": "100 accounts free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 accounts free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Direct bank API access for balances and transactions",
    "bestFor": "Teams already on Teller or shopping the payments & billing category; there is a free tier (100 accounts free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "mtls",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "telnyx-messaging",
    "name": "Telnyx Messaging",
    "category": "messaging",
    "website": "https://telnyx.com",
    "docs": "https://developers.telnyx.com/",
    "keyUrl": "https://telnyx.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Programmable SMS and MMS on a private IP network",
    "bestFor": "Teams already on Telnyx or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "telnyx-voice",
    "name": "Telnyx Voice",
    "category": "media",
    "website": "https://telnyx.com",
    "docs": "https://developers.telnyx.com/",
    "keyUrl": "https://telnyx.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Programmable voice, SIP trunking, and call control",
    "bestFor": "Teams already on Telnyx or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "temporal-cloud",
    "name": "Temporal Cloud",
    "category": "backend",
    "website": "https://temporal.io",
    "docs": "https://temporal.io/docs",
    "keyUrl": "https://temporal.io",
    "pricing": "Usage Based",
    "freeTier": "$1000 free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: $1000 free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 64,
    "docsScore": 66,
    "community": 61,
    "reliability": 66,
    "scalability": 65,
    "description": "Durable execution platform for reliable workflows",
    "bestFor": "Teams already on Temporal or shopping the database & backend category; there is a free tier ($1000 free credit) to try it on.",
    "sdk": [
      "Go",
      "Java",
      "Python",
      "JavaScript",
      "PHP",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "mtls",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "textmagic",
    "name": "TextMagic",
    "category": "messaging",
    "website": "https://textmagic.com",
    "docs": "https://developers.textmagic.com/",
    "keyUrl": "https://textmagic.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Business SMS messaging and number lookup API",
    "bestFor": "Teams already on TextMagic or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "textrazor",
    "name": "TextRazor",
    "category": "ai",
    "website": "https://textrazor.com",
    "docs": "https://textrazor.com/docs",
    "keyUrl": "https://textrazor.com",
    "pricing": "Freemium",
    "freeTier": "500 req/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 500 req/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Entity extraction, classification, and NLP analysis",
    "bestFor": "Teams already on TextRazor or shopping the ai & machine learning category; there is a free tier (500 req/day free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "theoplayer",
    "name": "THEOplayer",
    "category": "media",
    "website": "https://theoplayer.com",
    "docs": "https://www.theoplayer.com/docs",
    "keyUrl": "https://theoplayer.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Cross-platform video player SDK and API",
    "bestFor": "Teams already on THEO Technologies or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "thoughtspot",
    "name": "ThoughtSpot",
    "category": "observability",
    "website": "https://thoughtspot.com",
    "docs": "https://developers.thoughtspot.com/",
    "keyUrl": "https://thoughtspot.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Search-driven analytics and embedded BI APIs",
    "bestFor": "Teams already on ThoughtSpot or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "analytics",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "thunes",
    "name": "Thunes",
    "category": "payments",
    "website": "https://thunes.com",
    "docs": "https://developers.thunes.com/",
    "keyUrl": "https://thunes.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Partner only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 35,
    "docsScore": 40,
    "community": 33,
    "reliability": 42,
    "scalability": 42,
    "description": "Global cross-border payments network API",
    "bestFor": "Teams already on Thunes or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tidb-cloud",
    "name": "TiDB Cloud",
    "category": "backend",
    "website": "https://pingcap.com",
    "docs": "https://docs.pingcap.com/",
    "keyUrl": "https://pingcap.com",
    "pricing": "Freemium",
    "freeTier": "Free serverless cluster",
    "pricingNotes": "Freemium pricing; quoted limit: Free serverless cluster. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Distributed HTAP MySQL-compatible database",
    "bestFor": "Teams already on PingCAP or shopping the database & backend category; there is a free tier (Free serverless cluster) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tidio",
    "name": "Tidio",
    "category": "messaging",
    "website": "https://tidio.com",
    "docs": "https://developers.tidio.com/",
    "keyUrl": "https://tidio.com",
    "pricing": "Freemium",
    "freeTier": "Free plan available",
    "pricingNotes": "Freemium pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Live chat and chatbot platform API",
    "bestFor": "Teams already on Tidio or shopping the email & messaging category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "support_chat",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "timescale",
    "name": "Timescale",
    "category": "backend",
    "website": "https://timescale.com",
    "docs": "https://docs.timescale.com/",
    "keyUrl": "https://timescale.com",
    "pricing": "Freemium",
    "freeTier": "Free trial",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Postgres for time-series and real-time analytics",
    "bestFor": "Teams already on Timescale or shopping the database & backend category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Java"
    ],
    "install": null,
    "caps": [
      "realtime",
      "analytics",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tinify",
    "name": "Tinify",
    "category": "storage",
    "website": "https://tinypng.com",
    "docs": "https://developers.tinypng.com/",
    "keyUrl": "https://tinypng.com",
    "pricing": "Freemium",
    "freeTier": "500 compressions/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 500 compressions/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "TinyPNG image compression and resizing API",
    "bestFor": "Teams already on Tinify or shopping the storage & media category; there is a free tier (500 compressions/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tink",
    "name": "Tink",
    "category": "payments",
    "website": "https://tink.com",
    "docs": "https://docs.tink.com/",
    "keyUrl": "https://tink.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "European open banking data and payment initiation",
    "bestFor": "Teams already on Visa or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tinybird",
    "name": "Tinybird",
    "category": "backend",
    "website": "https://tinybird.co",
    "docs": "https://tinybird.co/docs",
    "keyUrl": "https://tinybird.co",
    "pricing": "Freemium",
    "freeTier": "Free build plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free build plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Realtime analytics APIs built on ClickHouse",
    "bestFor": "Teams already on Tinybird or shopping the database & backend category; there is a free tier (Free build plan) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "realtime",
      "analytics",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "tipalti",
    "name": "Tipalti",
    "category": "payments",
    "website": "https://tipalti.com",
    "docs": "https://developers.tipalti.com/",
    "keyUrl": "https://tipalti.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 41,
    "docsScore": 45,
    "community": 39,
    "reliability": 47,
    "scalability": 47,
    "description": "Global mass payouts and supplier payment automation",
    "bestFor": "Teams already on Tipalti or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      ".NET",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "together-ai",
    "name": "Together AI",
    "category": "ai",
    "website": "https://together.ai",
    "docs": "https://docs.together.ai/",
    "keyUrl": "https://together.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Fast inference and fine-tuning for 200+ open models",
    "bestFor": "Teams already on Together AI or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "transak",
    "name": "Transak",
    "category": "payments",
    "website": "https://transak.com",
    "docs": "https://docs.transak.com/",
    "keyUrl": "https://transak.com",
    "pricing": "Usage Based",
    "freeTier": "Staging free",
    "pricingNotes": "Usage-based pricing; quoted limit: Staging free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Global crypto on-ramp and off-ramp integration",
    "bestFor": "Teams already on Transak or shopping the payments & billing category; there is a free tier (Staging free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "transloadit",
    "name": "Transloadit",
    "category": "storage",
    "website": "https://transloadit.com",
    "docs": "https://transloadit.com/docs",
    "keyUrl": "https://transloadit.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credits",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "File uploading and encoding pipeline as a service",
    "bestFor": "Teams already on Transloadit or shopping the storage & media category; there is a free tier (Trial credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "file_upload",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "transmit-security",
    "name": "Transmit Security",
    "category": "auth",
    "website": "https://transmitsecurity.com",
    "docs": "https://transmitsecurity.com/docs",
    "keyUrl": "https://transmitsecurity.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Plan dependent. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 51,
    "docsScore": 54,
    "community": 48,
    "reliability": 55,
    "scalability": 55,
    "description": "Identity orchestration, fraud, and detection APIs",
    "bestFor": "Teams already on Transmit Security or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "treasury-prime",
    "name": "Treasury Prime",
    "category": "payments",
    "website": "https://treasuryprime.com",
    "docs": "https://docs.treasuryprime.com/",
    "keyUrl": "https://treasuryprime.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Embedded banking and payments API for fintechs",
    "bestFor": "Teams already on Treasury Prime or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "trieve",
    "name": "Trieve",
    "category": "search",
    "website": "https://trieve.ai",
    "docs": "https://docs.trieve.ai/",
    "keyUrl": "https://trieve.ai",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 24,
    "docsScore": 30,
    "community": 23,
    "reliability": 32,
    "scalability": 33,
    "description": "All-in-one hybrid search and RAG infrastructure API",
    "bestFor": "Teams already on Trieve or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Rust"
    ],
    "install": null,
    "caps": [
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "trolley",
    "name": "Trolley",
    "category": "payments",
    "website": "https://trolley.com",
    "docs": "https://docs.trolley.com/",
    "keyUrl": "https://trolley.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 33,
    "docsScore": 38,
    "community": 31,
    "reliability": 40,
    "scalability": 40,
    "description": "Contractor and creator payouts with tax compliance",
    "bestFor": "Teams already on Trolley or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "truelayer",
    "name": "TrueLayer",
    "category": "payments",
    "website": "https://truelayer.com",
    "docs": "https://docs.truelayer.com/",
    "keyUrl": "https://truelayer.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "Open banking payments and account data in Europe",
    "bestFor": "Teams already on TrueLayer or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "trulioo",
    "name": "Trulioo",
    "category": "auth",
    "website": "https://trulioo.com",
    "docs": "https://developers.trulioo.com/",
    "keyUrl": "https://trulioo.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Enterprise pricing. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 57,
    "docsScore": 59,
    "community": 54,
    "reliability": 60,
    "scalability": 60,
    "description": "Global identity and business verification data",
    "bestFor": "Teams already on Trulioo or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET",
      "Python"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "turbopuffer",
    "name": "Turbopuffer",
    "category": "search",
    "website": "https://turbopuffer.com",
    "docs": "https://docs.turbopuffer.com/",
    "keyUrl": "https://turbopuffer.com",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Serverless vector and full-text search on object storage",
    "bestFor": "Teams already on turbopuffer or shopping the search & vector category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go",
      "Rust"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "turso",
    "name": "Turso",
    "category": "backend",
    "website": "https://turso.tech",
    "docs": "https://turso.tech/docs",
    "keyUrl": "https://turso.tech",
    "pricing": "Freemium",
    "freeTier": "Free starter plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free starter plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "Edge-hosted SQLite (libSQL) with embedded replicas",
    "bestFor": "Teams already on Turso or shopping the database & backend category; there is a free tier (Free starter plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust",
      "PHP"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "twicpics",
    "name": "TwicPics",
    "category": "storage",
    "website": "https://twicpics.com",
    "docs": "https://docs.twicpics.com/",
    "keyUrl": "https://twicpics.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Responsive media optimization and delivery",
    "bestFor": "Teams already on TwicPics or shopping the storage & media category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "twilio-elastic-sip-trunking",
    "name": "Twilio Elastic SIP Trunking",
    "category": "media",
    "website": "https://twilio.com",
    "docs": "https://twilio.com/docs/sip-trunking",
    "keyUrl": "https://console.twilio.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Programmable SIP trunking with global connectivity",
    "bestFor": "Teams already on Twilio or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "twilio-verify",
    "name": "Twilio Verify",
    "category": "auth",
    "website": "https://twilio.com",
    "docs": "https://twilio.com/docs/verify",
    "keyUrl": "https://console.twilio.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per verification. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 84,
    "docsScore": 84,
    "community": 80,
    "reliability": 83,
    "scalability": 81,
    "description": "OTP verification over SMS, voice, email, and push",
    "bestFor": "Teams already on Twilio or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms",
      "email",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "twilio-voice",
    "name": "Twilio Voice",
    "category": "media",
    "website": "https://twilio.com",
    "docs": "https://twilio.com/docs/voice",
    "keyUrl": "https://console.twilio.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 94,
    "docsScore": 93,
    "community": 89,
    "reliability": 92,
    "scalability": 89,
    "description": "Programmable voice calls, IVR, conferencing, and SIP",
    "bestFor": "Teams already on Twilio or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "twitch-api",
    "name": "Twitch API",
    "category": "media",
    "website": "https://twitch.tv",
    "docs": "https://developers.twitch.tv/",
    "keyUrl": "https://twitch.tv",
    "pricing": "Free",
    "freeTier": "800 points/min",
    "pricingNotes": "Free pricing; quoted limit: 800 points/min. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Streams, chat, clips, and channel data for Twitch",
    "bestFor": "Teams already on Amazon or shopping the voice & video category; there is a free tier (800 points/min) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "typesense-cloud",
    "name": "Typesense Cloud",
    "category": "search",
    "website": "https://typesense.org",
    "docs": "https://typesense.org/docs",
    "keyUrl": "https://cloud.typesense.org",
    "pricing": "Freemium",
    "freeTier": "Self-host free",
    "pricingNotes": "Freemium pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Open-source typo-tolerant search engine",
    "bestFor": "Teams already on Typesense or shopping the search & vector category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      "Go",
      ".NET",
      "Swift",
      "Dart"
    ],
    "install": null,
    "caps": [
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ultralytics-hub",
    "name": "Ultralytics HUB",
    "category": "ai",
    "website": "https://ultralytics.com",
    "docs": "https://docs.ultralytics.com/",
    "keyUrl": "https://ultralytics.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "YOLO model training and inference platform API",
    "bestFor": "Teams already on Ultralytics or shopping the ai & machine learning category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "ultravox",
    "name": "Ultravox",
    "category": "media",
    "website": "https://ultravox.ai",
    "docs": "https://docs.ultravox.ai/",
    "keyUrl": "https://ultravox.ai",
    "pricing": "Freemium",
    "freeTier": "Free minutes",
    "pricingNotes": "Freemium pricing; quoted limit: Free minutes. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Open speech-to-speech model and realtime voice API",
    "bestFor": "Teams already on Fixie or shopping the voice & video category; there is a free tier (Free minutes) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "realtime",
      "speech_to_text"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "umami",
    "name": "Umami",
    "category": "observability",
    "website": "https://umami.is",
    "docs": "https://umami.is/docs",
    "keyUrl": "https://umami.is",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Open-source self-hosted web analytics with API",
    "bestFor": "Teams already on Umami or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "unify",
    "name": "Unify",
    "category": "ai",
    "website": "https://unify.ai",
    "docs": "https://docs.unify.ai/",
    "keyUrl": "https://unify.ai",
    "pricing": "Freemium",
    "freeTier": "Free credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "LLM routing and benchmarking across providers",
    "bestFor": "Teams already on Unify or shopping the ai & machine learning category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "maps_location"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "unipile",
    "name": "Unipile",
    "category": "messaging",
    "website": "https://unipile.com",
    "docs": "https://docs.unipile.com/",
    "keyUrl": "https://unipile.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 26,
    "docsScore": 31,
    "community": 25,
    "reliability": 34,
    "scalability": 35,
    "description": "Unified messaging API for LinkedIn, email, and WhatsApp",
    "bestFor": "Teams already on Unipile or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "email",
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "unit",
    "name": "Unit",
    "category": "payments",
    "website": "https://unit.co",
    "docs": "https://docs.unit.co/",
    "keyUrl": "https://unit.co",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 43,
    "docsScore": 47,
    "community": 41,
    "reliability": 49,
    "scalability": 48,
    "description": "Banking-as-a-service for cards, accounts, and payments",
    "bestFor": "Teams already on Unit Finance or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "unkey",
    "name": "Unkey",
    "category": "auth",
    "website": "https://unkey.com",
    "docs": "https://unkey.com/docs",
    "keyUrl": "https://unkey.com",
    "pricing": "Freemium",
    "freeTier": "150k verifications/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 150k verifications/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "API key management, verification, and rate limiting",
    "bestFor": "Teams already on Unkey or shopping the authentication category; there is a free tier (150k verifications/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Rust",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "unleash",
    "name": "Unleash",
    "category": "observability",
    "website": "https://getunleash.io",
    "docs": "https://docs.getunleash.io/",
    "keyUrl": "https://getunleash.io",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Open-source feature management with private hosting",
    "bestFor": "Teams already on Unleash or shopping the analytics & monitoring category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET",
      "PHP",
      "Ruby",
      "Rust"
    ],
    "install": null,
    "caps": [
      "hosting",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "unreal-speech",
    "name": "Unreal Speech",
    "category": "ai",
    "website": "https://unrealspeech.com",
    "docs": "https://docs.unrealspeech.com/",
    "keyUrl": "https://unrealspeech.com",
    "pricing": "Freemium",
    "freeTier": "250k chars free",
    "pricingNotes": "Freemium pricing; quoted limit: 250k chars free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Low-cost text-to-speech synthesis API",
    "bestFor": "Teams already on Unreal Speech or shopping the ai & machine learning category; there is a free tier (250k chars free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "text_to_speech"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "uploadcare",
    "name": "Uploadcare",
    "category": "storage",
    "website": "https://uploadcare.com",
    "docs": "https://uploadcare.com/docs",
    "keyUrl": "https://uploadcare.com",
    "pricing": "Freemium",
    "freeTier": "3GB free",
    "pricingNotes": "Freemium pricing; quoted limit: 3GB free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 56,
    "docsScore": 58,
    "community": 53,
    "reliability": 60,
    "scalability": 59,
    "description": "File uploading, processing, and delivery CDN",
    "bestFor": "Teams already on Uploadcare or shopping the storage & media category; there is a free tier (3GB free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "cdn",
      "file_upload"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "upstash-qstash",
    "name": "Upstash QStash",
    "category": "backend",
    "website": "https://upstash.com",
    "docs": "https://upstash.com/docs/qstash",
    "keyUrl": "https://console.upstash.com",
    "pricing": "Freemium",
    "freeTier": "500 messages/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 500 messages/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Serverless message queue and scheduler over HTTP",
    "bestFor": "Teams already on Upstash or shopping the database & backend category; there is a free tier (500 messages/day free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "upstash-vector",
    "name": "Upstash Vector",
    "category": "search",
    "website": "https://upstash.com",
    "docs": "https://upstash.com/docs/vector",
    "keyUrl": "https://console.upstash.com",
    "pricing": "Freemium",
    "freeTier": "10k queries/day free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k queries/day free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Serverless vector database with per-request pricing",
    "bestFor": "Teams already on Upstash or shopping the search & vector category; there is a free tier (10k queries/day free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "uptimerobot",
    "name": "UptimeRobot",
    "category": "observability",
    "website": "https://uptimerobot.com",
    "docs": "https://uptimerobot.com/api",
    "keyUrl": "https://uptimerobot.com",
    "pricing": "Freemium",
    "freeTier": "50 monitors free",
    "pricingNotes": "Freemium pricing; quoted limit: 50 monitors free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Website and API uptime monitoring with a free tier",
    "bestFor": "Teams already on UptimeRobot or shopping the analytics & monitoring category; there is a free tier (50 monitors free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Go"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "userfront",
    "name": "Userfront",
    "category": "auth",
    "website": "https://userfront.com",
    "docs": "https://userfront.com/docs",
    "keyUrl": "https://userfront.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Auth and access control toolkit for web apps",
    "bestFor": "Teams already on Userfront or shopping the authentication category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "val-town",
    "name": "Val Town",
    "category": "backend",
    "website": "https://val.town",
    "docs": "https://docs.val.town/",
    "keyUrl": "https://val.town",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Write and deploy small serverless TypeScript functions",
    "bestFor": "Teams already on Val Town or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "TypeScript"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vapi",
    "name": "Vapi",
    "category": "media",
    "website": "https://vapi.ai",
    "docs": "https://docs.vapi.ai/",
    "keyUrl": "https://vapi.ai",
    "pricing": "Usage Based",
    "freeTier": "Free credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Voice AI agent orchestration with telephony integration",
    "bestFor": "Teams already on Vapi or shopping the voice & video category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native",
      "Flutter"
    ],
    "install": null,
    "caps": [
      "video_calling",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vectara",
    "name": "Vectara",
    "category": "search",
    "website": "https://vectara.com",
    "docs": "https://docs.vectara.com/",
    "keyUrl": "https://vectara.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Managed RAG-as-a-service with grounded generation",
    "bestFor": "Teams already on Vectara or shopping the search & vector category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vellum",
    "name": "Vellum",
    "category": "ai",
    "website": "https://vellum.ai",
    "docs": "https://docs.vellum.ai/",
    "keyUrl": "https://vellum.ai",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Prompt engineering, workflows, and evaluation platform",
    "bestFor": "Teams already on Vellum or shopping the ai & machine learning category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Go"
    ],
    "install": null,
    "caps": [
      "llm",
      "background_jobs"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vercel-functions",
    "name": "Vercel Functions",
    "category": "backend",
    "website": "https://vercel.com",
    "docs": "https://vercel.com/docs/functions",
    "keyUrl": "https://vercel.com/account/tokens",
    "pricing": "Freemium",
    "freeTier": "Free hobby tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free hobby tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Serverless and edge functions with framework integration",
    "bestFor": "Teams already on Vercel or shopping the database & backend category; there is a free tier (Free hobby tier) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "veriff",
    "name": "Veriff",
    "category": "auth",
    "website": "https://veriff.com",
    "docs": "https://developers.veriff.com/",
    "keyUrl": "https://veriff.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Plan dependent. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Automated identity verification and proof of address",
    "bestFor": "Teams already on Veriff or shopping the authentication category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Python",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vertex",
    "name": "Vertex",
    "category": "payments",
    "website": "https://vertexinc.com",
    "docs": "https://developers.vertexinc.com/",
    "keyUrl": "https://vertexinc.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 45,
    "docsScore": 49,
    "community": 43,
    "reliability": 50,
    "scalability": 50,
    "description": "Enterprise indirect tax determination and compliance",
    "bestFor": "Teams already on Vertex Inc or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "veryfi",
    "name": "Veryfi",
    "category": "ai",
    "website": "https://veryfi.com",
    "docs": "https://docs.veryfi.com/",
    "keyUrl": "https://veryfi.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Receipt, invoice, and bank statement OCR API",
    "bestFor": "Teams already on Veryfi or shopping the ai & machine learning category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "subscriptions"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vespa-cloud",
    "name": "Vespa Cloud",
    "category": "search",
    "website": "https://vespa.ai",
    "docs": "https://docs.vespa.ai/",
    "keyUrl": "https://vespa.ai",
    "pricing": "Freemium",
    "freeTier": "Free trial credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Big-data serving engine for search, ranking, and RAG",
    "bestFor": "Teams already on Vespa.ai or shopping the search & vector category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Java",
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "mtls",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "viber-bot-api",
    "name": "Viber Bot API",
    "category": "messaging",
    "website": "https://viber.com",
    "docs": "https://developers.viber.com/",
    "keyUrl": "https://viber.com",
    "pricing": "Free",
    "freeTier": "Free with account",
    "pricingNotes": "Free pricing; quoted limit: Free with account. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Build Viber chatbots and public accounts",
    "bestFor": "Teams already on Rakuten or shopping the email & messaging category; there is a free tier (Free with account) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "videosdk",
    "name": "VideoSDK",
    "category": "media",
    "website": "https://videosdk.live",
    "docs": "https://docs.videosdk.live/",
    "keyUrl": "https://videosdk.live",
    "pricing": "Freemium",
    "freeTier": "10k min/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k min/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Programmable video, audio, and AI agent SDKs",
    "bestFor": "Teams already on VideoSDK.live or shopping the voice & video category; there is a free tier (10k min/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Swift",
      "Kotlin",
      "React Native",
      "Flutter"
    ],
    "install": null,
    "caps": [
      "llm",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vimeo",
    "name": "Vimeo",
    "category": "storage",
    "website": "https://vimeo.com",
    "docs": "https://developers.vimeo.com/",
    "keyUrl": "https://vimeo.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Video hosting, upload, and player customization API",
    "bestFor": "Teams already on Vimeo or shopping the storage & media category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "file_upload",
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vimeo-livestream",
    "name": "Vimeo Livestream",
    "category": "media",
    "website": "https://vimeo.com",
    "docs": "https://developers.vimeo.com/",
    "keyUrl": "https://vimeo.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Live event streaming and video hosting APIs",
    "bestFor": "Teams already on Vimeo or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "hosting"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vocode",
    "name": "Vocode",
    "category": "media",
    "website": "https://vocode.dev",
    "docs": "https://vocode.dev/docs",
    "keyUrl": "https://vocode.dev",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "Open-source library and API for voice AI agents",
    "bestFor": "Teams already on Vocode or shopping the voice & video category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vonage-messages",
    "name": "Vonage Messages",
    "category": "messaging",
    "website": "https://vonage.com",
    "docs": "https://developers.vonage.com/",
    "keyUrl": "https://vonage.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Unified SMS, MMS, WhatsApp, Viber, and Messenger API",
    "bestFor": "Teams already on Vonage or shopping the email & messaging category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vonage-verify",
    "name": "Vonage Verify",
    "category": "auth",
    "website": "https://vonage.com",
    "docs": "https://developers.vonage.com/",
    "keyUrl": "https://vonage.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 71,
    "docsScore": 72,
    "community": 67,
    "reliability": 72,
    "scalability": 71,
    "description": "Multi-channel two-factor verification workflows",
    "bestFor": "Teams already on Vonage or shopping the authentication category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "background_jobs",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vonage-video-api",
    "name": "Vonage Video API",
    "category": "media",
    "website": "https://vonage.com",
    "docs": "https://developers.vonage.com/",
    "keyUrl": "https://vonage.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "WebRTC video sessions, recording, and broadcasting",
    "bestFor": "Teams already on Vonage or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "voximplant",
    "name": "Voximplant",
    "category": "media",
    "website": "https://voximplant.com",
    "docs": "https://docs.voximplant.com/",
    "keyUrl": "https://voximplant.com",
    "pricing": "Usage Based",
    "freeTier": "Trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Serverless voice, video, and messaging platform",
    "bestFor": "Teams already on Voximplant or shopping the voice & video category; there is a free tier (Trial credit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Swift",
      "Kotlin"
    ],
    "install": null,
    "caps": [
      "hosting",
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "voyage-ai",
    "name": "Voyage AI",
    "category": "ai",
    "website": "https://voyageai.com",
    "docs": "https://docs.voyageai.com/",
    "keyUrl": "https://voyageai.com",
    "pricing": "Freemium",
    "freeTier": "200M free tokens",
    "pricingNotes": "Freemium pricing; quoted limit: 200M free tokens. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 54,
    "docsScore": 57,
    "community": 51,
    "reliability": 58,
    "scalability": 57,
    "description": "State-of-the-art embedding and reranking models",
    "bestFor": "Teams already on MongoDB or shopping the ai & machine learning category; there is a free tier (200M free tokens) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "embeddings",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "voyage-rerank",
    "name": "Voyage Rerank",
    "category": "search",
    "website": "https://voyageai.com",
    "docs": "https://voyageai.com/docs/reranker",
    "keyUrl": "https://voyageai.com",
    "pricing": "Freemium",
    "freeTier": "Free tokens",
    "pricingNotes": "Freemium pricing; quoted limit: Free tokens. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Reranking models to boost retrieval precision",
    "bestFor": "Teams already on MongoDB or shopping the search & vector category; there is a free tier (Free tokens) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "vwo",
    "name": "VWO",
    "category": "observability",
    "website": "https://vwo.com",
    "docs": "https://developers.vwo.com/",
    "keyUrl": "https://vwo.com",
    "pricing": "Subscription",
    "freeTier": "Free trial",
    "pricingNotes": "Paid pricing; quoted limit: Free trial. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "A/B testing, personalization, and insights APIs",
    "bestFor": "Teams already on Wingify or shopping the analytics & monitoring category; there is a free tier (Free trial) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "ab_testing",
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "w-and-b-weave",
    "name": "W&B Weave",
    "category": "ai",
    "website": "https://wandb.ai",
    "docs": "https://weave-docs.wandb.ai/",
    "keyUrl": "https://wandb.ai",
    "pricing": "Freemium",
    "freeTier": "Free personal tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free personal tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "Experiment tracking and LLM application evaluation",
    "bestFor": "Teams already on Weights & Biases or shopping the ai & machine learning category; there is a free tier (Free personal tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm",
      "ab_testing"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wasabi",
    "name": "Wasabi",
    "category": "storage",
    "website": "https://wasabi.com",
    "docs": "https://docs.wasabi.com/",
    "keyUrl": "https://wasabi.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Hot cloud storage with no egress or API fees",
    "bestFor": "Teams already on Wasabi or shopping the storage & media category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "aws-sigv4",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wave",
    "name": "Wave",
    "category": "payments",
    "website": "https://waveapps.com",
    "docs": "https://developers.waveapps.com/",
    "keyUrl": "https://waveapps.com",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Free small-business accounting and invoicing API",
    "bestFor": "Teams already on H&R Block or shopping the payments & billing category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "graphql",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "weaviate-cloud",
    "name": "Weaviate Cloud",
    "category": "search",
    "website": "https://weaviate.io",
    "docs": "https://weaviate.io/developers/weaviate",
    "keyUrl": "https://weaviate.io",
    "pricing": "Freemium",
    "freeTier": "14-day sandbox free",
    "pricingNotes": "Freemium pricing; quoted limit: 14-day sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 72,
    "docsScore": 73,
    "community": 68,
    "reliability": 73,
    "scalability": 72,
    "description": "Open-source vector database with hybrid search modules",
    "bestFor": "Teams already on Weaviate or shopping the search & vector category; there is a free tier (14-day sandbox free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "webflow",
    "name": "Webflow",
    "category": "backend",
    "website": "https://webflow.com",
    "docs": "https://developers.webflow.com/",
    "keyUrl": "https://webflow.com",
    "pricing": "Subscription",
    "freeTier": "Free plan limited",
    "pricingNotes": "Paid pricing; quoted limit: Free plan limited. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Site, CMS, and ecommerce data APIs for Webflow projects",
    "bestFor": "Teams already on Webflow or shopping the database & backend category; there is a free tier (Free plan limited) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "webpagetest",
    "name": "WebPageTest",
    "category": "observability",
    "website": "https://webpagetest.org",
    "docs": "https://docs.webpagetest.org/api/",
    "keyUrl": "https://webpagetest.org",
    "pricing": "Freemium",
    "freeTier": "Free API credits",
    "pricingNotes": "Freemium pricing; quoted limit: Free API credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Detailed web performance testing and waterfall API",
    "bestFor": "Teams already on Catchpoint or shopping the analytics & monitoring category; there is a free tier (Free API credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP"
    ],
    "install": null,
    "caps": [
      "analytics"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "whatsapp-business-cloud-api",
    "name": "WhatsApp Business Cloud API",
    "category": "messaging",
    "website": "https://meta.com",
    "docs": "https://developers.facebook.com/docs/whatsapp",
    "keyUrl": "https://meta.com",
    "pricing": "Usage Based",
    "freeTier": "Free service conversations",
    "pricingNotes": "Usage-based pricing; quoted limit: Free service conversations. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 86,
    "docsScore": 85,
    "community": 82,
    "reliability": 85,
    "scalability": 83,
    "description": "Send and receive WhatsApp business messages",
    "bestFor": "Teams already on Meta or shopping the email & messaging category; there is a free tier (Free service conversations) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "sms"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "whereby-embedded",
    "name": "Whereby Embedded",
    "category": "media",
    "website": "https://whereby.com",
    "docs": "https://docs.whereby.com/",
    "keyUrl": "https://whereby.com",
    "pricing": "Freemium",
    "freeTier": "2k min/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 2k min/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Embed video meetings with a single iframe or SDK",
    "bestFor": "Teams already on Whereby or shopping the voice & video category; there is a free tier (2k min/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      "React Native"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wise-platform",
    "name": "Wise Platform",
    "category": "payments",
    "website": "https://wise.com",
    "docs": "https://developers.wise.com/",
    "keyUrl": "https://wise.com",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Multi-currency transfers and account infrastructure",
    "bestFor": "Teams already on Wise or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "currency_fx",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wistia",
    "name": "Wistia",
    "category": "storage",
    "website": "https://wistia.com",
    "docs": "https://wistia.com/docs",
    "keyUrl": "https://wistia.com",
    "pricing": "Freemium",
    "freeTier": "10 videos free",
    "pricingNotes": "Freemium pricing; quoted limit: 10 videos free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Business video hosting with engagement analytics",
    "bestFor": "Teams already on Wistia or shopping the storage & media category; there is a free tier (10 videos free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Ruby",
      "PHP"
    ],
    "install": null,
    "caps": [
      "video_streaming",
      "analytics",
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wompi",
    "name": "Wompi",
    "category": "payments",
    "website": "https://wompi.co",
    "docs": "https://developers.wompi.co/",
    "keyUrl": "https://wompi.co",
    "pricing": "Usage Based",
    "freeTier": "Sandbox free",
    "pricingNotes": "Usage-based pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 28,
    "docsScore": 33,
    "community": 27,
    "reliability": 36,
    "scalability": 36,
    "description": "Colombian payment gateway and checkout widget",
    "bestFor": "Teams already on Bancolombia or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wordpress-rest-api",
    "name": "WordPress REST API",
    "category": "backend",
    "website": "https://wordpress.org",
    "docs": "https://developer.wordpress.org/rest-api/",
    "keyUrl": "https://wordpress.org",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 76,
    "docsScore": 76,
    "community": 72,
    "reliability": 77,
    "scalability": 75,
    "description": "Read and write WordPress content programmatically",
    "bestFor": "Teams already on WordPress or shopping the database & backend category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "PHP",
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "workos",
    "name": "WorkOS",
    "category": "auth",
    "website": "https://workos.com",
    "docs": "https://workos.com/docs",
    "keyUrl": "https://workos.com",
    "pricing": "Freemium",
    "freeTier": "Free up to 1M users AuthKit",
    "pricingNotes": "Freemium pricing; quoted limit: Free up to 1M users AuthKit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Enterprise SSO, SCIM directory sync, and audit logs",
    "bestFor": "Teams already on WorkOS or shopping the authentication category; there is a free tier (Free up to 1M users AuthKit) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go",
      "Ruby",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "worldpay",
    "name": "Worldpay",
    "category": "payments",
    "website": "https://worldpay.com",
    "docs": "https://developers.worldpay.com/",
    "keyUrl": "https://worldpay.com",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Contract based. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 60,
    "docsScore": 62,
    "community": 57,
    "reliability": 63,
    "scalability": 62,
    "description": "Enterprise card acquiring and payment orchestration",
    "bestFor": "Teams already on FIS or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "wowza",
    "name": "Wowza",
    "category": "media",
    "website": "https://wowza.com",
    "docs": "https://developers.wowza.com/",
    "keyUrl": "https://wowza.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Enterprise live streaming and video delivery APIs",
    "bestFor": "Teams already on Wowza or shopping the voice & video category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "writer",
    "name": "Writer",
    "category": "ai",
    "website": "https://writer.com",
    "docs": "https://developers.writer.com/",
    "keyUrl": "https://writer.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Palmyra enterprise LLMs and knowledge graph APIs",
    "bestFor": "Teams already on Writer or shopping the ai & machine learning category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "xai-grok-api",
    "name": "xAI Grok API",
    "category": "ai",
    "website": "https://x.ai",
    "docs": "https://docs.x.ai/",
    "keyUrl": "https://x.ai",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Pay per token. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 74,
    "docsScore": 75,
    "community": 70,
    "reliability": 75,
    "scalability": 73,
    "description": "Grok models with reasoning, vision, and live search",
    "bestFor": "Teams already on xAI or shopping the ai & machine learning category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "vision_ocr",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "xata",
    "name": "Xata",
    "category": "backend",
    "website": "https://xata.io",
    "docs": "https://xata.io/docs",
    "keyUrl": "https://xata.io",
    "pricing": "Freemium",
    "freeTier": "Free tier available",
    "pricingNotes": "Freemium pricing; quoted limit: Free tier available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 44,
    "docsScore": 48,
    "community": 42,
    "reliability": 49,
    "scalability": 49,
    "description": "Serverless Postgres platform with branching",
    "bestFor": "Teams already on Xata or shopping the database & backend category; there is a free tier (Free tier available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Go"
    ],
    "install": null,
    "caps": [
      "hosting",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "xero",
    "name": "Xero",
    "category": "payments",
    "website": "https://xero.com",
    "docs": "https://developers.xero.com/",
    "keyUrl": "https://xero.com",
    "pricing": "Subscription",
    "freeTier": "Demo company free",
    "pricingNotes": "Paid pricing; quoted limit: Demo company free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 70,
    "docsScore": 71,
    "community": 67,
    "reliability": 72,
    "scalability": 70,
    "description": "Cloud accounting, invoices, and bank reconciliation API",
    "bestFor": "Teams already on Xero or shopping the payments & billing category; there is a free tier (Demo company free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      ".NET",
      "PHP",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "yoco",
    "name": "Yoco",
    "category": "payments",
    "website": "https://yoco.com",
    "docs": "https://developers.yoco.com/",
    "keyUrl": "https://yoco.com",
    "pricing": "Usage Based",
    "freeTier": "Test mode free",
    "pricingNotes": "Usage-based pricing; quoted limit: Test mode free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 30,
    "docsScore": 35,
    "community": 29,
    "reliability": 38,
    "scalability": 38,
    "description": "South African card payments and online checkout",
    "bestFor": "Teams already on Yoco or shopping the payments & billing category; there is a free tier (Test mode free) to try it on.",
    "sdk": [
      "JavaScript",
      "PHP",
      "Python"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "yodlee",
    "name": "Yodlee",
    "category": "payments",
    "website": "https://yodlee.com",
    "docs": "https://developers.yodlee.com/",
    "keyUrl": "https://yodlee.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 52,
    "docsScore": 55,
    "community": 49,
    "reliability": 56,
    "scalability": 56,
    "description": "Financial account aggregation and data enrichment",
    "bestFor": "Teams already on Envestnet or shopping the payments & billing category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "yoti",
    "name": "Yoti",
    "category": "auth",
    "website": "https://yoti.com",
    "docs": "https://developers.yoti.com/",
    "keyUrl": "https://yoti.com",
    "pricing": "Subscription",
    "freeTier": "Sandbox free",
    "pricingNotes": "Paid pricing; quoted limit: Sandbox free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 42,
    "docsScore": 46,
    "community": 40,
    "reliability": 48,
    "scalability": 48,
    "description": "Digital ID, age verification, and e-signing APIs",
    "bestFor": "Teams already on Yoti or shopping the authentication category; there is a free tier (Sandbox free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "kyc_identity",
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "you-com-api",
    "name": "You.com API",
    "category": "search",
    "website": "https://you.com",
    "docs": "https://documentation.you.com/",
    "keyUrl": "https://you.com",
    "pricing": "Freemium",
    "freeTier": "Free trial credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "Web search, news, and LLM-ready results",
    "bestFor": "Teams already on You.com or shopping the search & vector category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search",
      "llm"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "youtube-data-api",
    "name": "YouTube Data API",
    "category": "storage",
    "website": "https://google.com",
    "docs": "https://developers.google.com/youtube/v3",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "10k quota units/day",
    "pricingNotes": "Freemium pricing; quoted limit: 10k quota units/day. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 90,
    "docsScore": 89,
    "community": 86,
    "reliability": 89,
    "scalability": 86,
    "description": "Search, upload, and manage YouTube videos and channels",
    "bestFor": "Teams already on Google or shopping the storage & media category; there is a free tier (10k quota units/day) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "file_upload",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "youtube-live-streaming-api",
    "name": "YouTube Live Streaming API",
    "category": "media",
    "website": "https://google.com",
    "docs": "https://developers.google.com/youtube/v3/live",
    "keyUrl": "https://aistudio.google.com/app/apikey",
    "pricing": "Freemium",
    "freeTier": "Quota units/day",
    "pricingNotes": "Freemium pricing; quoted limit: Quota units/day. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 66,
    "docsScore": 67,
    "community": 63,
    "reliability": 68,
    "scalability": 67,
    "description": "Create and manage YouTube live broadcasts",
    "bestFor": "Teams already on Google or shopping the voice & video category; there is a free tier (Quota units/day) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "PHP",
      ".NET"
    ],
    "install": null,
    "caps": [
      "video_streaming"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "yugabytedb-managed",
    "name": "YugabyteDB Managed",
    "category": "backend",
    "website": "https://yugabyte.com",
    "docs": "https://docs.yugabyte.com/",
    "keyUrl": "https://yugabyte.com",
    "pricing": "Freemium",
    "freeTier": "Free sandbox cluster",
    "pricingNotes": "Freemium pricing; quoted limit: Free sandbox cluster. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Distributed SQL built on Postgres compatibility",
    "bestFor": "Teams already on Yugabyte or shopping the database & backend category; there is a free tier (Free sandbox cluster) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zadarma",
    "name": "Zadarma",
    "category": "media",
    "website": "https://zadarma.com",
    "docs": "https://zadarma.com/en/support/api/",
    "keyUrl": "https://zadarma.com",
    "pricing": "Usage Based",
    "freeTier": "Free trial credit",
    "pricingNotes": "Usage-based pricing; quoted limit: Free trial credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Advanced",
    "pop": 18,
    "docsScore": 24,
    "community": 17,
    "reliability": 27,
    "scalability": 28,
    "description": "VoIP, virtual numbers, and PBX API",
    "bestFor": "Teams already on Zadarma or shopping the voice & video category; there is a free tier (Free trial credit) to try it on.",
    "sdk": [
      "PHP",
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "hmac-signature",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zamzar",
    "name": "Zamzar",
    "category": "storage",
    "website": "https://zamzar.com",
    "docs": "https://developers.zamzar.com/",
    "keyUrl": "https://zamzar.com",
    "pricing": "Freemium",
    "freeTier": "Free test plan",
    "pricingNotes": "Freemium pricing; quoted limit: Free test plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 38,
    "docsScore": 42,
    "community": 36,
    "reliability": 44,
    "scalability": 44,
    "description": "File conversion API supporting 1100+ formats",
    "bestFor": "Teams already on Zamzar or shopping the storage & media category; there is a free tier (Free test plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Ruby"
    ],
    "install": null,
    "caps": [
      "storage"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zendesk",
    "name": "Zendesk",
    "category": "messaging",
    "website": "https://zendesk.com",
    "docs": "https://developers.zendesk.com/",
    "keyUrl": "https://zendesk.com",
    "pricing": "Subscription",
    "freeTier": "Trial available",
    "pricingNotes": "Paid pricing; quoted limit: Trial available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 78,
    "docsScore": 78,
    "community": 74,
    "reliability": 78,
    "scalability": 76,
    "description": "Support tickets, help center, and chat APIs",
    "bestFor": "Teams already on Zendesk or shopping the email & messaging category; there is a free tier (Trial available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Ruby",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "support_chat",
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zenserp",
    "name": "Zenserp",
    "category": "search",
    "website": "https://zenserp.com",
    "docs": "https://zenserp.com/documentation",
    "keyUrl": "https://zenserp.com",
    "pricing": "Freemium",
    "freeTier": "50 requests/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 50 requests/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 22,
    "docsScore": 28,
    "community": 21,
    "reliability": 31,
    "scalability": 32,
    "description": "Real-time SERP scraping API",
    "bestFor": "Teams already on Zenserp or shopping the search & vector category; there is a free tier (50 requests/mo free) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "realtime",
      "web_scraping",
      "search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zeptomail",
    "name": "ZeptoMail",
    "category": "messaging",
    "website": "https://zoho.com",
    "docs": "https://www.zoho.com/zeptomail/help/api/",
    "keyUrl": "https://zoho.com",
    "pricing": "Usage Based",
    "freeTier": "10k free credits",
    "pricingNotes": "Usage-based pricing; quoted limit: 10k free credits. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 34,
    "docsScore": 39,
    "community": 32,
    "reliability": 41,
    "scalability": 41,
    "description": "Transactional-only email delivery service",
    "bestFor": "Teams already on Zoho or shopping the email & messaging category; there is a free tier (10k free credits) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zerobounce",
    "name": "ZeroBounce",
    "category": "messaging",
    "website": "https://zerobounce.net",
    "docs": "https://developers.zerobounce.net/",
    "keyUrl": "https://zerobounce.net",
    "pricing": "Freemium",
    "freeTier": "100 validations/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 100 validations/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 48,
    "docsScore": 51,
    "community": 46,
    "reliability": 53,
    "scalability": 52,
    "description": "Email validation, scoring, and deliverability toolkit",
    "bestFor": "Teams already on ZeroBounce or shopping the email & messaging category; there is a free tier (100 validations/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "email"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zeroentropy",
    "name": "ZeroEntropy",
    "category": "search",
    "website": "https://zeroentropy.dev",
    "docs": "https://docs.zeroentropy.dev/",
    "keyUrl": "https://zeroentropy.dev",
    "pricing": "Freemium",
    "freeTier": "Free credit",
    "pricingNotes": "Freemium pricing; quoted limit: Free credit. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 18,
    "docsScore": 24,
    "community": 17,
    "reliability": 27,
    "scalability": 28,
    "description": "Retrieval and reranking API for accurate search",
    "bestFor": "Teams already on ZeroEntropy or shopping the search & vector category; there is a free tier (Free credit) to try it on.",
    "sdk": [
      "Python",
      "JavaScript"
    ],
    "install": null,
    "caps": [
      "search",
      "vector_search"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zhipu-glm",
    "name": "Zhipu GLM",
    "category": "ai",
    "website": "https://bigmodel.cn",
    "docs": "https://docs.bigmodel.cn/",
    "keyUrl": "https://bigmodel.cn",
    "pricing": "Usage Based",
    "freeTier": "Free tier models",
    "pricingNotes": "Usage-based pricing; quoted limit: Free tier models. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 50,
    "docsScore": 53,
    "community": 48,
    "reliability": 55,
    "scalability": 54,
    "description": "GLM model family for chat, vision, and code",
    "bestFor": "Teams already on Zhipu AI or shopping the ai & machine learning category; there is a free tier (Free tier models) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java"
    ],
    "install": null,
    "caps": [
      "vision_ocr"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zilliz-cloud",
    "name": "Zilliz Cloud",
    "category": "search",
    "website": "https://zilliz.com",
    "docs": "https://docs.zilliz.com/",
    "keyUrl": "https://zilliz.com",
    "pricing": "Freemium",
    "freeTier": "Free serverless tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free serverless tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 62,
    "docsScore": 64,
    "community": 59,
    "reliability": 65,
    "scalability": 64,
    "description": "Fully managed Milvus vector database service",
    "bestFor": "Teams already on Zilliz or shopping the search & vector category; there is a free tier (Free serverless tier) to try it on.",
    "sdk": [
      "Python",
      "JavaScript",
      "Java",
      "Go",
      ".NET"
    ],
    "install": null,
    "caps": [
      "vector_search",
      "database"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "bearer-token",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zip",
    "name": "Zip",
    "category": "payments",
    "website": "https://zip.co",
    "docs": "https://developers.zip.co/",
    "keyUrl": "https://zip.co",
    "pricing": "Usage Based",
    "freeTier": null,
    "pricingNotes": "Usage-based pricing; quoted limit: Merchant only. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Easy",
    "pop": 36,
    "docsScore": 40,
    "community": 34,
    "reliability": 43,
    "scalability": 43,
    "description": "Installment payments and merchant checkout API",
    "bestFor": "Teams already on Zip Co or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "PHP"
    ],
    "install": null,
    "caps": [
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "api-key",
      "paid",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zitadel",
    "name": "Zitadel",
    "category": "auth",
    "website": "https://zitadel.com",
    "docs": "https://zitadel.com/docs",
    "keyUrl": "https://zitadel.com",
    "pricing": "Freemium",
    "freeTier": "Free cloud tier",
    "pricingNotes": "Freemium pricing; quoted limit: Free cloud tier. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Open-source cloud-native identity with multi-tenancy",
    "bestFor": "Teams already on Zitadel or shopping the authentication category; there is a free tier (Free cloud tier) to try it on.",
    "sdk": [
      "Go",
      "JavaScript",
      "Java",
      ".NET"
    ],
    "install": null,
    "caps": [
      "auth"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "grpc",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zoho-books",
    "name": "Zoho Books",
    "category": "payments",
    "website": "https://zoho.com",
    "docs": "https://www.zoho.com/books/api/v3/",
    "keyUrl": "https://zoho.com",
    "pricing": "Subscription",
    "freeTier": "Free plan available",
    "pricingNotes": "Paid pricing; quoted limit: Free plan available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 46,
    "docsScore": 49,
    "community": 44,
    "reliability": 51,
    "scalability": 51,
    "description": "Accounting, invoicing, and inventory APIs",
    "bestFor": "Teams already on Zoho or shopping the payments & billing category; there is a free tier (Free plan available) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      "Java"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zoom-meeting-api",
    "name": "Zoom Meeting API",
    "category": "media",
    "website": "https://zoom.us",
    "docs": "https://developers.zoom.us/",
    "keyUrl": "https://zoom.us",
    "pricing": "Freemium",
    "freeTier": "Rate limited by plan",
    "pricingNotes": "Freemium pricing; quoted limit: Rate limited by plan. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 80,
    "docsScore": 80,
    "community": 76,
    "reliability": 80,
    "scalability": 78,
    "description": "Create, manage, and record Zoom meetings programmatically",
    "bestFor": "Teams already on Zoom or shopping the voice & video category; there is a free tier (Rate limited by plan) to try it on.",
    "sdk": [
      "JavaScript",
      "Python",
      "PHP",
      ".NET",
      "Java"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zoom-video-sdk",
    "name": "Zoom Video SDK",
    "category": "media",
    "website": "https://zoom.us",
    "docs": "https://developers.zoom.us/",
    "keyUrl": "https://zoom.us",
    "pricing": "Freemium",
    "freeTier": "10k min/mo free",
    "pricingNotes": "Freemium pricing; quoted limit: 10k min/mo free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 68,
    "docsScore": 69,
    "community": 65,
    "reliability": 70,
    "scalability": 68,
    "description": "Embed Zoom-powered video into custom applications",
    "bestFor": "Teams already on Zoom or shopping the voice & video category; there is a free tier (10k min/mo free) to try it on.",
    "sdk": [
      "JavaScript",
      "Swift",
      "Kotlin",
      ".NET",
      "React Native",
      "Flutter"
    ],
    "install": null,
    "caps": [
      "video_calling"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "jwt",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zulip",
    "name": "Zulip",
    "category": "messaging",
    "website": "https://zulip.com",
    "docs": "https://zulip.com/api/",
    "keyUrl": "https://zulip.com",
    "pricing": "Open Source",
    "freeTier": "Self-host free",
    "pricingNotes": "Open Source pricing; quoted limit: Self-host free. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 32,
    "docsScore": 37,
    "community": 30,
    "reliability": 39,
    "scalability": 40,
    "description": "Threaded team chat with a complete REST API",
    "bestFor": "Teams already on Zulip or shopping the email & messaging category; there is a free tier (Self-host free) to try it on.",
    "sdk": [
      "JavaScript",
      "Python"
    ],
    "install": null,
    "caps": [
      "in_app_notifications"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "basic-auth",
      "free-tier",
      "directory"
    ],
    "source": "directory"
  },
  {
    "slug": "zuora",
    "name": "Zuora",
    "category": "payments",
    "website": "https://zuora.com",
    "docs": "https://developers.zuora.com/",
    "keyUrl": "https://zuora.com",
    "pricing": "Subscription",
    "freeTier": null,
    "pricingNotes": "Paid pricing; quoted limit: Sandbox available. Imported from the API directory — check the provider's page before budgeting.",
    "cost": null,
    "difficulty": "Moderate",
    "pop": 58,
    "docsScore": 60,
    "community": 55,
    "reliability": 61,
    "scalability": 60,
    "description": "Enterprise subscription billing and revenue automation",
    "bestFor": "Teams already on Zuora or shopping the payments & billing category. Paid from the first call, so price it before you build on it.",
    "sdk": [
      "JavaScript",
      "Java",
      ".NET",
      "Python"
    ],
    "install": null,
    "caps": [
      "subscriptions",
      "payments"
    ],
    "alts": [],
    "regions": [],
    "tags": [
      "rest",
      "oauth-2-0",
      "paid",
      "directory"
    ],
    "source": "directory"
  }
];

export const DIRECTORY_CAPABILITY_STRENGTH: Record<
  string,
  Partial<Record<CapabilityId, number>>
> = {
  "openai-api": {
    "embeddings": 1,
    "llm": 0.55,
    "image_generation": 0.55
  },
  "anthropic-api": {
    "vision_ocr": 1,
    "llm": 0.55
  },
  "google-gemini-api": {
    "llm": 1
  },
  "azure-openai-service": {
    "llm": 1
  },
  "amazon-bedrock": {
    "llm": 1
  },
  "hugging-face-inference": {
    "hosting": 1,
    "llm": 0.55
  },
  "google-vertex-ai": {
    "llm": 1
  },
  "google-cloud-vision": {
    "vision_ocr": 1,
    "image_generation": 0.55
  },
  "cohere": {
    "embeddings": 1,
    "vector_search": 0.55,
    "llm": 0.55
  },
  "amazon-sagemaker": {
    "hosting": 1,
    "llm": 0.55
  },
  "amazon-rekognition": {
    "moderation": 1,
    "search": 0.55,
    "image_generation": 0.55
  },
  "azure-ai-speech": {
    "speech_to_text": 1,
    "text_to_speech": 0.55
  },
  "xai-grok-api": {
    "vision_ocr": 1,
    "search": 0.55
  },
  "deepseek-api": {
    "llm": 1
  },
  "google-cloud-speech-to-text": {
    "speech_to_text": 1,
    "video_streaming": 0.55
  },
  "together-ai": {
    "llm": 1
  },
  "azure-ai-vision": {
    "vision_ocr": 1,
    "image_generation": 0.55
  },
  "google-cloud-text-to-speech": {
    "text_to_speech": 1
  },
  "amazon-polly": {
    "text_to_speech": 1
  },
  "black-forest-labs-flux": {
    "image_generation": 1
  },
  "fireworks-ai": {
    "llm": 1
  },
  "aws-textract": {
    "vision_ocr": 1
  },
  "amazon-transcribe": {
    "speech_to_text": 1
  },
  "runway": {
    "llm": 1
  },
  "fal-ai": {
    "image_generation": 1
  },
  "nvidia-nim": {
    "llm": 1
  },
  "alibaba-dashscope": {
    "vision_ocr": 1
  },
  "cloudflare-workers-ai": {
    "background_jobs": 1,
    "hosting": 0.55,
    "llm": 0.55
  },
  "langsmith": {
    "llm": 1
  },
  "azure-document-intelligence": {
    "vision_ocr": 1
  },
  "modal": {
    "hosting": 1,
    "llm": 0.55
  },
  "roboflow": {
    "vision_ocr": 1
  },
  "runpod": {
    "hosting": 1,
    "llm": 0.55
  },
  "synthesia": {
    "llm": 1
  },
  "amazon-comprehend": {
    "llm": 1
  },
  "clarifai": {
    "vision_ocr": 1
  },
  "heygen": {
    "translation": 1,
    "video_streaming": 0.55,
    "llm": 0.55
  },
  "ibm-watsonx-ai": {
    "llm": 1
  },
  "ai21-labs": {
    "llm": 1
  },
  "baseten": {
    "hosting": 1,
    "llm": 0.55
  },
  "cartesia": {
    "text_to_speech": 1
  },
  "langfuse": {
    "llm": 1
  },
  "leonardo-ai": {
    "image_generation": 1
  },
  "luma-dream-machine": {
    "image_generation": 1
  },
  "voyage-ai": {
    "embeddings": 1,
    "llm": 0.55
  },
  "cerebras-inference": {
    "llm": 1
  },
  "jina-ai": {
    "embeddings": 1,
    "llm": 0.55
  },
  "moonshot-ai-kimi": {
    "llm": 1
  },
  "playht": {
    "text_to_speech": 1,
    "llm": 0.55
  },
  "ultralytics-hub": {
    "llm": 1
  },
  "azure-ai-content-safety": {
    "moderation": 1,
    "image_generation": 0.55
  },
  "ideogram": {
    "image_generation": 1
  },
  "kling-ai": {
    "image_generation": 1
  },
  "w-and-b-weave": {
    "llm": 1,
    "ab_testing": 0.55
  },
  "zhipu-glm": {
    "vision_ocr": 1
  },
  "browserbase": {
    "llm": 1
  },
  "deepinfra": {
    "hosting": 1,
    "llm": 0.55
  },
  "hive-ai": {
    "moderation": 1,
    "llm": 0.55
  },
  "portkey": {
    "caching": 1,
    "maps_location": 0.55,
    "llm": 0.55
  },
  "speechmatics": {
    "speech_to_text": 1,
    "realtime": 0.55
  },
  "d-id": {
    "llm": 1
  },
  "datarobot": {
    "hosting": 1,
    "llm": 0.55
  },
  "e2b": {
    "llm": 1
  },
  "helicone": {
    "llm": 1,
    "caching": 0.55
  },
  "lambda-inference": {
    "llm": 1
  },
  "perspective-api": {
    "moderation": 1,
    "llm": 0.55
  },
  "writer": {
    "llm": 1
  },
  "braintrust": {
    "llm": 1,
    "logging": 0.55
  },
  "diffbot": {
    "llm": 1
  },
  "h2o-ai": {
    "llm": 1
  },
  "nanonets": {
    "vision_ocr": 1,
    "background_jobs": 0.55
  },
  "rev-ai": {
    "speech_to_text": 1
  },
  "sambanova-cloud": {
    "llm": 1
  },
  "arize-phoenix": {
    "llm": 1
  },
  "recraft": {
    "image_generation": 1,
    "vector_search": 0.55
  },
  "resemble-ai": {
    "text_to_speech": 1,
    "llm": 0.55
  },
  "composio": {
    "llm": 1
  },
  "pika": {
    "llm": 1
  },
  "gladia": {
    "speech_to_text": 1,
    "realtime": 0.55
  },
  "murf-ai": {
    "llm": 1
  },
  "nebius-ai-studio": {
    "llm": 1
  },
  "sightengine": {
    "moderation": 1,
    "image_generation": 0.55
  },
  "veryfi": {
    "vision_ocr": 1,
    "subscriptions": 0.55
  },
  "eden-ai": {
    "llm": 1
  },
  "freepik-api": {
    "image_generation": 1
  },
  "ocr-space": {
    "vision_ocr": 1,
    "image_generation": 0.55
  },
  "speechify": {
    "text_to_speech": 1
  },
  "nomic-atlas": {
    "embeddings": 1,
    "llm": 0.55
  },
  "reka-ai": {
    "image_generation": 1
  },
  "segmind": {
    "hosting": 1,
    "llm": 0.55
  },
  "humanloop": {
    "llm": 1
  },
  "rossum": {
    "vision_ocr": 1
  },
  "symbl-ai": {
    "llm": 1
  },
  "getimg-ai": {
    "image_generation": 1
  },
  "hedra": {
    "llm": 1
  },
  "mixedbread": {
    "embeddings": 1,
    "vector_search": 0.55,
    "llm": 0.55
  },
  "textrazor": {
    "llm": 1
  },
  "vellum": {
    "llm": 1,
    "background_jobs": 0.55
  },
  "lovo-genny": {
    "llm": 1
  },
  "promptlayer": {
    "llm": 1,
    "logging": 0.55
  },
  "unify": {
    "llm": 1,
    "maps_location": 0.55
  },
  "unreal-speech": {
    "text_to_speech": 1
  },
  "google-analytics-data-api": {
    "analytics": 1,
    "realtime": 0.55
  },
  "datadog": {
    "error_monitoring": 1
  },
  "prometheus": {
    "analytics": 1
  },
  "opentelemetry": {
    "analytics": 1
  },
  "amplitude": {
    "analytics": 1
  },
  "new-relic": {
    "analytics": 1
  },
  "segment": {
    "maps_location": 1,
    "crm": 0.55,
    "analytics": 0.55
  },
  "grafana-cloud": {
    "analytics": 1
  },
  "launchdarkly": {
    "feature_flags": 1,
    "ab_testing": 0.55
  },
  "pagerduty": {
    "scheduling": 1,
    "analytics": 0.55
  },
  "power-bi-rest-api": {
    "analytics": 1
  },
  "splunk": {
    "logging": 1,
    "analytics": 0.55
  },
  "dynatrace": {
    "analytics": 1
  },
  "elastic-observability": {
    "error_monitoring": 1
  },
  "fivetran": {
    "analytics": 1
  },
  "google-pagespeed-insights": {
    "analytics": 1
  },
  "tableau": {
    "analytics": 1
  },
  "datadog-rum": {
    "analytics": 1
  },
  "optimizely": {
    "ab_testing": 1,
    "analytics": 0.55
  },
  "airbyte": {
    "analytics": 1
  },
  "metabase": {
    "analytics": 1
  },
  "statsig": {
    "feature_flags": 1,
    "ab_testing": 0.55
  },
  "looker": {
    "analytics": 1
  },
  "honeycomb": {
    "analytics": 1
  },
  "logrocket": {
    "error_monitoring": 1,
    "analytics": 0.55
  },
  "matomo": {
    "analytics": 1
  },
  "microsoft-clarity": {
    "analytics": 1
  },
  "rudderstack": {
    "analytics": 1
  },
  "uptimerobot": {
    "analytics": 1
  },
  "hotjar": {
    "analytics": 1
  },
  "apache-superset": {
    "analytics": 1
  },
  "fullstory": {
    "analytics": 1
  },
  "heap": {
    "analytics": 1
  },
  "opsgenie": {
    "analytics": 1
  },
  "rollbar": {
    "error_monitoring": 1,
    "realtime": 0.55
  },
  "statuspage": {
    "analytics": 1
  },
  "bugsnag": {
    "error_monitoring": 1
  },
  "pingdom": {
    "payments": 1,
    "analytics": 0.55
  },
  "pendo": {
    "analytics": 1
  },
  "split": {
    "ab_testing": 1,
    "analytics": 0.55
  },
  "hightouch": {
    "analytics": 1
  },
  "webpagetest": {
    "analytics": 1
  },
  "axiom": {
    "logging": 1,
    "hosting": 0.55
  },
  "cube": {
    "analytics": 1
  },
  "snowplow": {
    "analytics": 1
  },
  "sumo-logic": {
    "logging": 1,
    "analytics": 0.55
  },
  "unleash": {
    "hosting": 1,
    "analytics": 0.55
  },
  "checkly": {
    "analytics": 1
  },
  "growthbook": {
    "feature_flags": 1,
    "ab_testing": 0.55
  },
  "signoz": {
    "error_monitoring": 1
  },
  "umami": {
    "analytics": 1
  },
  "vwo": {
    "ab_testing": 1,
    "analytics": 0.55
  },
  "mparticle": {
    "crm": 1,
    "analytics": 0.55
  },
  "flagsmith": {
    "feature_flags": 1
  },
  "logz-io": {
    "analytics": 1
  },
  "incident-io": {
    "analytics": 1
  },
  "raygun": {
    "error_monitoring": 1
  },
  "site24x7": {
    "analytics": 1
  },
  "census": {
    "analytics": 1
  },
  "configcat": {
    "feature_flags": 1
  },
  "coralogix": {
    "logging": 1,
    "analytics": 0.55
  },
  "cribl": {
    "maps_location": 1,
    "analytics": 0.55
  },
  "honeybadger": {
    "error_monitoring": 1,
    "background_jobs": 0.55
  },
  "statuscake": {
    "analytics": 1
  },
  "thoughtspot": {
    "analytics": 1,
    "search": 0.55
  },
  "fathom-analytics": {
    "analytics": 1
  },
  "mode": {
    "analytics": 1
  },
  "countly": {
    "error_monitoring": 1,
    "analytics": 0.55
  },
  "cronitor": {
    "background_jobs": 1,
    "analytics": 0.55
  },
  "eppo": {
    "feature_flags": 1,
    "ab_testing": 0.55
  },
  "grafana-oncall": {
    "maps_location": 1,
    "analytics": 0.55
  },
  "hex": {
    "analytics": 1
  },
  "mezmo": {
    "logging": 1
  },
  "chronosphere": {
    "analytics": 1
  },
  "healthchecks-io": {
    "background_jobs": 1,
    "analytics": 0.55
  },
  "highlight-io": {
    "logging": 1
  },
  "sematext": {
    "logging": 1
  },
  "estuary-flow": {
    "video_streaming": 1,
    "realtime": 0.55,
    "analytics": 0.55
  },
  "speedcurve": {
    "error_monitoring": 1,
    "analytics": 0.55
  },
  "debugbear": {
    "analytics": 1
  },
  "instatus": {
    "analytics": 1
  },
  "jitsu": {
    "realtime": 1,
    "analytics": 0.55
  },
  "simple-analytics": {
    "analytics": 1
  },
  "june": {
    "analytics": 1
  },
  "calibre": {
    "analytics": 1
  },
  "okta-workforce-identity": {
    "auth": 1
  },
  "microsoft-entra-id": {
    "auth": 1
  },
  "amazon-cognito": {
    "auth": 1
  },
  "twilio-verify": {
    "sms": 1,
    "email": 0.55,
    "auth": 0.55
  },
  "keycloak": {
    "auth": 1
  },
  "workos": {
    "auth": 1
  },
  "auth-js": {
    "auth": 1
  },
  "stytch": {
    "auth": 1
  },
  "google-recaptcha-enterprise": {
    "moderation": 1,
    "auth": 0.55
  },
  "have-i-been-pwned": {
    "auth": 1
  },
  "plaid-identity": {
    "auth": 1
  },
  "vonage-verify": {
    "background_jobs": 1,
    "auth": 0.55
  },
  "duo-security": {
    "auth": 1
  },
  "cloudflare-turnstile": {
    "auth": 1
  },
  "fusionauth": {
    "auth": 1
  },
  "onfido": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "ory-kratos": {
    "auth": 1
  },
  "supertokens": {
    "auth": 1
  },
  "ory-hydra": {
    "auth": 1
  },
  "sinch-verification": {
    "sms": 1,
    "auth": 0.55
  },
  "appwrite-account": {
    "auth": 1
  },
  "descope": {
    "auth": 1
  },
  "jumio": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "ping-identity-pingone": {
    "auth": 1
  },
  "onelogin": {
    "auth": 1
  },
  "sumsub": {
    "kyc_identity": 1,
    "payments": 0.55,
    "auth": 0.55
  },
  "hcaptcha": {
    "auth": 1
  },
  "frontegg": {
    "auth": 1
  },
  "veriff": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "jumpcloud": {
    "auth": 1
  },
  "magic": {
    "auth": 1,
    "payments": 0.55
  },
  "sift": {
    "auth": 1
  },
  "telesign": {
    "pdf_generation": 1,
    "auth": 0.55
  },
  "zitadel": {
    "auth": 1
  },
  "trulioo": {
    "auth": 1
  },
  "authentik": {
    "auth": 1
  },
  "socure": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "loginradius": {
    "auth": 1
  },
  "openfga": {
    "auth": 1
  },
  "logto": {
    "auth": 1
  },
  "authzed-spicedb": {
    "database": 1,
    "auth": 0.55
  },
  "beyond-identity": {
    "auth": 1
  },
  "ipqualityscore": {
    "email": 1,
    "auth": 0.55
  },
  "permit-io": {
    "auth": 1
  },
  "transmit-security": {
    "auth": 1
  },
  "hanko": {
    "auth": 1
  },
  "oso-cloud": {
    "auth": 1
  },
  "seon": {
    "auth": 1
  },
  "arkose-labs": {
    "auth": 1
  },
  "cerbos-hub": {
    "auth": 1
  },
  "casdoor": {
    "auth": 1
  },
  "incode": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "unkey": {
    "auth": 1
  },
  "passage": {
    "auth": 1
  },
  "styra-das": {
    "auth": 1
  },
  "prove": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "id-me": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "shufti-pro": {
    "vision_ocr": 1,
    "kyc_identity": 0.55,
    "auth": 0.55
  },
  "au10tix": {
    "auth": 1
  },
  "castle": {
    "auth": 1
  },
  "corbado": {
    "auth": 1
  },
  "signicat": {
    "auth": 1
  },
  "propelauth": {
    "auth": 1
  },
  "yoti": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "aserto": {
    "auth": 1
  },
  "idenfy": {
    "kyc_identity": 1,
    "auth": 0.55
  },
  "boxyhq-saml-jackson": {
    "auth": 1
  },
  "nhost-auth": {
    "auth": 1
  },
  "scalekit": {
    "auth": 1,
    "llm": 0.55
  },
  "userfront": {
    "auth": 1
  },
  "authsignal": {
    "auth": 1
  },
  "authgear": {
    "auth": 1
  },
  "passkeys-io": {
    "auth": 1
  },
  "loginllama": {
    "auth": 1
  },
  "aws-lambda": {
    "hosting": 1
  },
  "cloud-firestore": {
    "realtime": 1,
    "database": 0.55,
    "hosting": 0.55
  },
  "amazon-dynamodb": {
    "hosting": 1,
    "database": 0.55
  },
  "google-bigquery": {
    "hosting": 1,
    "database": 0.55
  },
  "amazon-rds": {
    "database": 1
  },
  "firebase-realtime-database": {
    "database": 1,
    "realtime": 0.55
  },
  "amazon-sqs": {
    "database": 1
  },
  "redis-cloud": {
    "caching": 1,
    "vector_search": 0.55
  },
  "snowflake": {
    "database": 1
  },
  "cloudflare-workers": {
    "background_jobs": 1,
    "hosting": 0.55
  },
  "databricks": {
    "database": 1,
    "background_jobs": 0.55
  },
  "amazon-aurora": {
    "database": 1
  },
  "google-cloud-run": {
    "hosting": 1
  },
  "amazon-sns": {
    "sms": 1,
    "email": 0.55,
    "background_jobs": 0.55
  },
  "vercel-functions": {
    "hosting": 1
  },
  "wordpress-rest-api": {
    "database": 1
  },
  "azure-cosmos-db": {
    "database": 1
  },
  "amazon-redshift": {
    "database": 1
  },
  "clickhouse-cloud": {
    "realtime": 1,
    "analytics": 0.55,
    "database": 0.55
  },
  "google-cloud-pub-sub": {
    "realtime": 1,
    "database": 0.55
  },
  "strapi": {
    "database": 1
  },
  "ngrok": {
    "database": 1
  },
  "azure-functions": {
    "hosting": 1
  },
  "confluent-cloud": {
    "database": 1
  },
  "contentful": {
    "database": 1
  },
  "amazon-eventbridge": {
    "background_jobs": 1,
    "hosting": 0.55
  },
  "appwrite": {
    "database": 1,
    "auth": 0.55
  },
  "neo4j-aura": {
    "database": 1
  },
  "amazon-elasticache": {
    "caching": 1
  },
  "netlify-functions": {
    "hosting": 1
  },
  "sanity": {
    "database": 1
  },
  "temporal-cloud": {
    "background_jobs": 1
  },
  "azure-service-bus": {
    "background_jobs": 1
  },
  "cockroachdb-cloud": {
    "database": 1
  },
  "google-cloud-spanner": {
    "database": 1
  },
  "hasura": {
    "database": 1
  },
  "cloudflare-workers-kv": {
    "background_jobs": 1,
    "caching": 0.55
  },
  "webflow": {
    "database": 1
  },
  "influxdb-cloud": {
    "database": 1
  },
  "turso": {
    "database": 1
  },
  "cloudflare-d1": {
    "hosting": 1,
    "database": 0.55
  },
  "directus": {
    "database": 1
  },
  "google-cloud-bigtable": {
    "database": 1
  },
  "storyblok": {
    "cdn": 1,
    "database": 0.55
  },
  "tidb-cloud": {
    "database": 1
  },
  "aiven": {
    "database": 1
  },
  "camunda": {
    "database": 1
  },
  "payload-cms": {
    "database": 1
  },
  "timescale": {
    "realtime": 1,
    "analytics": 0.55,
    "database": 0.55
  },
  "cloudflare-durable-objects": {
    "hosting": 1
  },
  "deno-deploy": {
    "hosting": 1
  },
  "prismic": {
    "database": 1
  },
  "singlestore": {
    "payments": 1,
    "realtime": 0.55,
    "database": 0.55
  },
  "redpanda-cloud": {
    "video_streaming": 1,
    "database": 0.55
  },
  "svix": {
    "database": 1
  },
  "yugabytedb-managed": {
    "database": 1
  },
  "amazon-neptune": {
    "database": 1
  },
  "hygraph": {
    "database": 1
  },
  "motherduck": {
    "hosting": 1,
    "analytics": 0.55
  },
  "upstash-qstash": {
    "background_jobs": 1,
    "hosting": 0.55
  },
  "xata": {
    "hosting": 1,
    "database": 0.55
  },
  "builder-io": {
    "pdf_generation": 1,
    "database": 0.55
  },
  "cloudamqp": {
    "database": 1
  },
  "tinybird": {
    "realtime": 1,
    "analytics": 0.55,
    "database": 0.55
  },
  "arangodb-oasis": {
    "database": 1
  },
  "contentstack": {
    "database": 1
  },
  "aerospike": {
    "database": 1,
    "realtime": 0.55
  },
  "datocms": {
    "cdn": 1,
    "database": 0.55
  },
  "momento": {
    "caching": 1,
    "hosting": 0.55
  },
  "postgraphile": {
    "database": 1
  },
  "questdb": {
    "database": 1
  },
  "hookdeck": {
    "database": 1
  },
  "nhost": {
    "database": 1,
    "auth": 0.55
  },
  "buttercms": {
    "database": 1
  },
  "dgraph": {
    "database": 1
  },
  "firebolt": {
    "database": 1,
    "analytics": 0.55
  },
  "back4app": {
    "hosting": 1
  },
  "koyeb": {
    "background_jobs": 1,
    "hosting": 0.55
  },
  "materialize": {
    "database": 1,
    "video_streaming": 0.55
  },
  "memgraph": {
    "database": 1,
    "video_streaming": 0.55
  },
  "starrocks": {
    "database": 1
  },
  "dragonfly-cloud": {
    "caching": 1,
    "database": 0.55
  },
  "risingwave": {
    "database": 1,
    "video_streaming": 0.55
  },
  "val-town": {
    "hosting": 1
  },
  "hatchet": {
    "background_jobs": 1
  },
  "cosmic": {
    "database": 1
  },
  "slack-web-api": {
    "in_app_notifications": 1
  },
  "discord-api": {
    "in_app_notifications": 1
  },
  "telegram-bot-api": {
    "in_app_notifications": 1
  },
  "amazon-ses": {
    "email": 1
  },
  "whatsapp-business-cloud-api": {
    "sms": 1
  },
  "mailchimp-marketing": {
    "email": 1
  },
  "zendesk": {
    "support_chat": 1,
    "in_app_notifications": 0.55
  },
  "intercom": {
    "llm": 1,
    "support_chat": 0.55,
    "in_app_notifications": 0.55
  },
  "microsoft-teams": {
    "video_calling": 1,
    "email": 0.55
  },
  "klaviyo": {
    "email": 1,
    "sms": 0.55
  },
  "vonage-messages": {
    "sms": 1
  },
  "brevo": {
    "email": 1,
    "sms": 0.55
  },
  "braze": {
    "email": 1
  },
  "facebook-messenger-platform": {
    "in_app_notifications": 1
  },
  "messagebird": {
    "email": 1
  },
  "instagram-messaging": {
    "email": 1
  },
  "plivo": {
    "sms": 1
  },
  "pubnub": {
    "realtime": 1,
    "email": 0.55
  },
  "ably": {
    "realtime": 1,
    "background_jobs": 0.55,
    "email": 0.55
  },
  "customer-io": {
    "email": 1,
    "sms": 0.55
  },
  "ghost-content-api": {
    "email": 1
  },
  "hunter": {
    "email": 1,
    "search": 0.55
  },
  "mailchimp-transactional": {
    "email": 1
  },
  "mailjet": {
    "email": 1
  },
  "sendbird": {
    "llm": 1,
    "in_app_notifications": 0.55
  },
  "sinch-sms": {
    "sms": 1
  },
  "infobip": {
    "sms": 1
  },
  "line-messaging-api": {
    "email": 1
  },
  "nylas": {
    "email": 1,
    "scheduling": 0.55
  },
  "activecampaign": {
    "email": 1,
    "crm": 0.55
  },
  "expo-push": {
    "push_notifications": 1
  },
  "sparkpost": {
    "email": 1,
    "analytics": 0.55
  },
  "telnyx-messaging": {
    "sms": 1
  },
  "freshdesk": {
    "support_chat": 1,
    "in_app_notifications": 0.55
  },
  "iterable": {
    "in_app_notifications": 1
  },
  "bandwidth-messaging": {
    "sms": 1
  },
  "kit": {
    "email": 1
  },
  "mailersend": {
    "email": 1,
    "sms": 0.55
  },
  "matrix-client-server-api": {
    "realtime": 1,
    "email": 0.55
  },
  "zerobounce": {
    "email": 1
  },
  "courier": {
    "in_app_notifications": 1
  },
  "front": {
    "email": 1
  },
  "mattermost": {
    "email": 1
  },
  "pusher-beams": {
    "push_notifications": 1
  },
  "gupshup": {
    "sms": 1
  },
  "help-scout": {
    "email": 1
  },
  "knock": {
    "in_app_notifications": 1,
    "background_jobs": 0.55,
    "email": 0.55
  },
  "airship": {
    "push_notifications": 1
  },
  "neverbounce": {
    "email": 1,
    "realtime": 0.55
  },
  "rocket-chat": {
    "realtime": 1,
    "in_app_notifications": 0.55
  },
  "abstract-email-validation": {
    "email": 1
  },
  "beehiiv": {
    "email": 1
  },
  "cometchat": {
    "in_app_notifications": 1
  },
  "clickatell": {
    "sms": 1
  },
  "kickbox": {
    "email": 1,
    "realtime": 0.55
  },
  "smtp2go": {
    "email": 1
  },
  "clicksend": {
    "sms": 1
  },
  "crisp": {
    "email": 1,
    "support_chat": 0.55
  },
  "gorgias": {
    "support_chat": 1,
    "in_app_notifications": 0.55
  },
  "kaleyra": {
    "email": 1
  },
  "zeptomail": {
    "email": 1
  },
  "elastic-email": {
    "email": 1
  },
  "loops": {
    "email": 1
  },
  "talkjs": {
    "in_app_notifications": 1
  },
  "textmagic": {
    "sms": 1
  },
  "zulip": {
    "in_app_notifications": 1
  },
  "emailable": {
    "email": 1,
    "realtime": 0.55
  },
  "viber-bot-api": {
    "sms": 1
  },
  "mailparser": {
    "email": 1
  },
  "tidio": {
    "support_chat": 1,
    "in_app_notifications": 0.55
  },
  "unipile": {
    "email": 1,
    "sms": 0.55
  },
  "millionverifier": {
    "email": 1
  },
  "cloudmailin": {
    "email": 1
  },
  "improvmx": {
    "email": 1
  },
  "46elks": {
    "sms": 1
  },
  "missive": {
    "email": 1
  },
  "plaid": {
    "payments": 1
  },
  "stripe-connect": {
    "payments": 1
  },
  "adyen": {
    "payments": 1
  },
  "square": {
    "payments": 1
  },
  "braintree": {
    "payments": 1
  },
  "quickbooks-online": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "chargebee": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "checkout-com": {
    "payments": 1
  },
  "klarna": {
    "payments": 1
  },
  "xero": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "mercadopago": {
    "payments": 1
  },
  "authorize-net": {
    "payments": 1,
    "subscriptions": 0.55
  },
  "gocardless": {
    "payments": 1,
    "subscriptions": 0.55
  },
  "stripe-tax": {
    "payments": 1
  },
  "avalara-avatax": {
    "payments": 1
  },
  "mollie": {
    "payments": 1,
    "subscriptions": 0.55
  },
  "paystack": {
    "payments": 1,
    "subscriptions": 0.55
  },
  "flutterwave": {
    "payments": 1
  },
  "recurly": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "cybersource": {
    "payments": 1
  },
  "afterpay": {
    "payments": 1
  },
  "wise-platform": {
    "currency_fx": 1,
    "payments": 0.55
  },
  "worldpay": {
    "payments": 1
  },
  "affirm": {
    "payments": 1
  },
  "airwallex": {
    "payments": 1,
    "currency_fx": 0.55
  },
  "circle": {
    "payments": 1
  },
  "payu": {
    "payments": 1
  },
  "zuora": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "m-pesa-daraja": {
    "payments": 1
  },
  "coinbase-commerce": {
    "payments": 1,
    "currency_fx": 0.55
  },
  "paytm-payments": {
    "payments": 1
  },
  "taxjar": {
    "payments": 1
  },
  "cashfree-payments": {
    "payments": 1
  },
  "marqeta": {
    "payments": 1
  },
  "fireblocks": {
    "payments": 1
  },
  "phonepe": {
    "payments": 1
  },
  "truelayer": {
    "payments": 1
  },
  "nuvei": {
    "payments": 1
  },
  "ramp": {
    "payments": 1
  },
  "yodlee": {
    "payments": 1
  },
  "brex": {
    "payments": 1
  },
  "moonpay": {
    "payments": 1
  },
  "tink": {
    "payments": 1
  },
  "rapyd": {
    "payments": 1
  },
  "freshbooks": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "maxio": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "pagseguro": {
    "payments": 1
  },
  "fastspring": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "payoneer": {
    "payments": 1
  },
  "bitpay": {
    "payments": 1,
    "subscriptions": 0.55
  },
  "increase": {
    "payments": 1
  },
  "mx": {
    "payments": 1
  },
  "zoho-books": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "dlocal": {
    "payments": 1,
    "currency_fx": 0.55
  },
  "gumroad": {
    "payments": 1
  },
  "vertex": {
    "payments": 1
  },
  "bill-com": {
    "payments": 1
  },
  "ebanx": {
    "payments": 1
  },
  "finicity": {
    "payments": 1
  },
  "lithic": {
    "payments": 1
  },
  "orb": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "currencycloud": {
    "payments": 1,
    "currency_fx": 0.55
  },
  "lago": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "unit": {
    "payments": 1
  },
  "juspay": {
    "payments": 1
  },
  "metronome": {
    "subscriptions": 1,
    "realtime": 0.55,
    "payments": 0.55
  },
  "transak": {
    "payments": 1
  },
  "pagar-me": {
    "payments": 1
  },
  "tipalti": {
    "payments": 1
  },
  "column": {
    "payments": 1
  },
  "salt-edge": {
    "payments": 1
  },
  "sezzle": {
    "payments": 1
  },
  "teller": {
    "payments": 1
  },
  "wave": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "belvo": {
    "payments": 1
  },
  "zip": {
    "payments": 1
  },
  "thunes": {
    "payments": 1
  },
  "conekta": {
    "payments": 1
  },
  "quaderno": {
    "subscriptions": 1,
    "payments": 0.55
  },
  "trolley": {
    "payments": 1
  },
  "amberflo": {
    "subscriptions": 1,
    "ab_testing": 0.55,
    "payments": 0.55
  },
  "nowpayments": {
    "payments": 1
  },
  "stigg": {
    "payments": 1
  },
  "treasury-prime": {
    "payments": 1
  },
  "yoco": {
    "payments": 1
  },
  "anrok": {
    "payments": 1
  },
  "melio": {
    "payments": 1
  },
  "wompi": {
    "payments": 1
  },
  "schematic": {
    "payments": 1
  },
  "highnote": {
    "payments": 1
  },
  "dots": {
    "payments": 1
  },
  "outseta": {
    "subscriptions": 1,
    "crm": 0.55,
    "payments": 0.55
  },
  "elasticsearch": {
    "search": 1,
    "analytics": 0.55
  },
  "openai-embeddings": {
    "embeddings": 1,
    "search": 0.55,
    "vector_search": 0.55
  },
  "pgvector": {
    "vector_search": 1,
    "database": 0.55
  },
  "qdrant-cloud": {
    "vector_search": 1,
    "search": 0.55
  },
  "google-custom-search-json-api": {
    "search": 1
  },
  "weaviate-cloud": {
    "vector_search": 1,
    "database": 0.55
  },
  "mongodb-atlas-vector-search": {
    "vector_search": 1,
    "search": 0.55
  },
  "azure-ai-search": {
    "vector_search": 1,
    "search": 0.55
  },
  "cohere-embed": {
    "embeddings": 1,
    "vector_search": 0.55
  },
  "milvus": {
    "vector_search": 1,
    "database": 0.55
  },
  "meilisearch-cloud": {
    "search": 1
  },
  "opensearch": {
    "search": 1
  },
  "serpapi": {
    "web_scraping": 1,
    "search": 0.55
  },
  "chroma": {
    "embeddings": 1,
    "database": 0.55,
    "vector_search": 0.55
  },
  "perplexity-sonar": {
    "realtime": 1,
    "search": 0.55
  },
  "amazon-opensearch-service": {
    "search": 1
  },
  "brave-search-api": {
    "search": 1
  },
  "cohere-rerank": {
    "vector_search": 1,
    "search": 0.55
  },
  "zilliz-cloud": {
    "vector_search": 1,
    "database": 0.55
  },
  "apify": {
    "web_scraping": 1,
    "search": 0.55
  },
  "redis-vector-search": {
    "vector_search": 1,
    "caching": 0.55
  },
  "exa": {
    "search": 1,
    "vector_search": 0.55
  },
  "google-vertex-ai-search": {
    "search": 1,
    "vector_search": 0.55
  },
  "typesense-cloud": {
    "search": 1
  },
  "tavily": {
    "vector_search": 1,
    "llm": 0.55,
    "search": 0.55
  },
  "bright-data-serp-api": {
    "search": 1
  },
  "jina-reader": {
    "llm": 1,
    "search": 0.55
  },
  "amazon-kendra": {
    "search": 1
  },
  "lancedb": {
    "vector_search": 1,
    "database": 0.55
  },
  "oxylabs-serp-scraper": {
    "search": 1,
    "web_scraping": 0.55
  },
  "scrapingbee": {
    "web_scraping": 1,
    "search": 0.55
  },
  "serper": {
    "search": 1
  },
  "algolia-recommend": {
    "search": 1
  },
  "coveo": {
    "search": 1
  },
  "dataforseo": {
    "search": 1
  },
  "vespa-cloud": {
    "search": 1,
    "vector_search": 0.55
  },
  "voyage-rerank": {
    "vector_search": 1,
    "search": 0.55
  },
  "vectara": {
    "vector_search": 1,
    "search": 0.55
  },
  "turbopuffer": {
    "vector_search": 1,
    "storage": 0.55
  },
  "you-com-api": {
    "search": 1,
    "llm": 0.55
  },
  "upstash-vector": {
    "vector_search": 1,
    "database": 0.55
  },
  "bloomreach-discovery": {
    "search": 1
  },
  "kagi-search-api": {
    "search": 1
  },
  "orama": {
    "vector_search": 1,
    "search": 0.55
  },
  "activeloop-deep-lake": {
    "database": 1,
    "search": 0.55
  },
  "constructor": {
    "search": 1
  },
  "lucidworks-fusion": {
    "search": 1
  },
  "relevance-ai": {
    "vector_search": 1,
    "llm": 0.55
  },
  "marqo": {
    "vector_search": 1,
    "search": 0.55
  },
  "myscale": {
    "vector_search": 1,
    "database": 0.55
  },
  "klevu": {
    "search": 1
  },
  "trieve": {
    "search": 1,
    "vector_search": 0.55
  },
  "doofinder": {
    "search": 1
  },
  "nuclia": {
    "search": 1,
    "vector_search": 0.55
  },
  "zenserp": {
    "realtime": 1,
    "web_scraping": 0.55,
    "search": 0.55
  },
  "epsilla": {
    "vector_search": 1,
    "database": 0.55
  },
  "sematext-site-search": {
    "search": 1,
    "analytics": 0.55
  },
  "zeroentropy": {
    "search": 1,
    "vector_search": 0.55
  },
  "amazon-s3": {
    "storage": 1
  },
  "google-cloud-storage": {
    "storage": 1
  },
  "azure-blob-storage": {
    "storage": 1
  },
  "google-drive-api": {
    "storage": 1
  },
  "youtube-data-api": {
    "file_upload": 1,
    "search": 0.55
  },
  "spotify-web-api": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "dropbox-api": {
    "storage": 1
  },
  "docusign-esignature": {
    "background_jobs": 1,
    "pdf_generation": 0.55,
    "storage": 0.55
  },
  "microsoft-onedrive": {
    "storage": 1
  },
  "mux-video": {
    "video_streaming": 1,
    "realtime": 0.55,
    "storage": 0.55
  },
  "fastly": {
    "cdn": 1,
    "realtime": 0.55
  },
  "backblaze-b2": {
    "storage": 1
  },
  "box": {
    "storage": 1
  },
  "vimeo": {
    "file_upload": 1,
    "video_streaming": 0.55
  },
  "imgix": {
    "cdn": 1,
    "realtime": 0.55
  },
  "apple-music-api": {
    "storage": 1
  },
  "cloudflare-images": {
    "cdn": 1
  },
  "minio": {
    "storage": 1
  },
  "cloudflare-stream": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "remove-bg": {
    "storage": 1
  },
  "adobe-pdf-services": {
    "vision_ocr": 1,
    "pdf_generation": 0.55,
    "storage": 0.55
  },
  "imagekit": {
    "storage": 1
  },
  "digitalocean-spaces": {
    "cdn": 1,
    "storage": 0.55
  },
  "tinify": {
    "storage": 1
  },
  "aws-elemental-mediaconvert": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "bunny-net": {
    "cdn": 1,
    "video_streaming": 0.55
  },
  "dropbox-sign": {
    "pdf_generation": 1,
    "storage": 0.55
  },
  "wasabi": {
    "storage": 1
  },
  "cloudconvert": {
    "storage": 1
  },
  "uploadcare": {
    "cdn": 1,
    "file_upload": 0.55
  },
  "jsdelivr": {
    "cdn": 1
  },
  "brightcove": {
    "storage": 1
  },
  "filestack": {
    "file_upload": 1
  },
  "api-video": {
    "file_upload": 1,
    "video_streaming": 0.55
  },
  "pandadoc": {
    "pdf_generation": 1,
    "storage": 0.55
  },
  "jw-player": {
    "video_streaming": 1,
    "hosting": 0.55,
    "storage": 0.55
  },
  "pinata": {
    "storage": 1
  },
  "nutrient-document-engine": {
    "pdf_generation": 1,
    "storage": 0.55
  },
  "wistia": {
    "video_streaming": 1,
    "analytics": 0.55,
    "storage": 0.55
  },
  "bitmovin": {
    "video_streaming": 1,
    "analytics": 0.55,
    "storage": 0.55
  },
  "photoroom": {
    "image_generation": 1,
    "storage": 0.55
  },
  "scaleway-object-storage": {
    "storage": 1
  },
  "soundcloud-api": {
    "file_upload": 1,
    "search": 0.55
  },
  "transloadit": {
    "file_upload": 1,
    "video_streaming": 0.55
  },
  "aspose-cloud": {
    "pdf_generation": 1,
    "storage": 0.55
  },
  "clipdrop": {
    "storage": 1
  },
  "deezer-api": {
    "storage": 1
  },
  "storj": {
    "storage": 1
  },
  "listen-notes": {
    "search": 1,
    "storage": 0.55
  },
  "shortpixel": {
    "cdn": 1,
    "pdf_generation": 0.55
  },
  "zamzar": {
    "storage": 1
  },
  "livepeer": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "convertapi": {
    "storage": 1
  },
  "keycdn": {
    "cdn": 1
  },
  "kraken-io": {
    "storage": 1
  },
  "pcloud": {
    "storage": 1
  },
  "docraptor": {
    "pdf_generation": 1,
    "storage": 0.55
  },
  "egnyte": {
    "storage": 1
  },
  "filebase": {
    "storage": 1
  },
  "podcast-index": {
    "search": 1,
    "storage": 0.55
  },
  "sirv": {
    "cdn": 1
  },
  "gumlet": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "pdfshift": {
    "pdf_generation": 1,
    "storage": 0.55
  },
  "twicpics": {
    "storage": 1
  },
  "anvil": {
    "background_jobs": 1,
    "pdf_generation": 0.55,
    "storage": 0.55
  },
  "bytescale": {
    "cdn": 1,
    "file_upload": 0.55
  },
  "cdn77": {
    "cdn": 1
  },
  "dacast": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "api2pdf": {
    "pdf_generation": 1,
    "hosting": 0.55,
    "storage": 0.55
  },
  "coconut": {
    "video_streaming": 1,
    "storage": 0.55
  },
  "twilio-voice": {
    "video_calling": 1
  },
  "openai-realtime-api": {
    "realtime": 1,
    "speech_to_text": 0.55
  },
  "zoom-meeting-api": {
    "video_calling": 1
  },
  "twitch-api": {
    "video_calling": 1
  },
  "zoom-video-sdk": {
    "video_calling": 1
  },
  "vonage-video-api": {
    "video_calling": 1
  },
  "youtube-live-streaming-api": {
    "video_streaming": 1
  },
  "microsoft-azure-communication-services": {
    "sms": 1,
    "video_calling": 0.55
  },
  "vapi": {
    "video_calling": 1,
    "llm": 0.55
  },
  "amazon-chime-sdk": {
    "realtime": 1,
    "video_calling": 0.55
  },
  "ringcentral": {
    "video_calling": 1,
    "sms": 0.55
  },
  "mux-live-streaming": {
    "video_streaming": 1
  },
  "telnyx-voice": {
    "video_calling": 1
  },
  "amazon-connect": {
    "video_calling": 1
  },
  "amazon-ivs": {
    "video_streaming": 1,
    "video_calling": 0.55
  },
  "cloudflare-stream-live": {
    "video_streaming": 1,
    "video_calling": 0.55
  },
  "otter-ai": {
    "speech_to_text": 1,
    "video_calling": 0.55
  },
  "plivo-voice": {
    "video_calling": 1
  },
  "retell-ai": {
    "llm": 1,
    "hosting": 0.55,
    "video_calling": 0.55
  },
  "deepgram-voice-agent": {
    "speech_to_text": 1,
    "text_to_speech": 0.55
  },
  "jitsi-as-a-service": {
    "video_calling": 1
  },
  "fireflies-ai": {
    "speech_to_text": 1,
    "video_calling": 0.55
  },
  "genesys-cloud": {
    "video_calling": 1
  },
  "sinch-voice": {
    "video_calling": 1
  },
  "bandwidth-voice": {
    "video_calling": 1
  },
  "cloudflare-realtime": {
    "video_calling": 1,
    "realtime": 0.55
  },
  "gong": {
    "analytics": 1,
    "video_calling": 0.55
  },
  "recall-ai": {
    "video_calling": 1
  },
  "signalwire": {
    "llm": 1,
    "video_calling": 0.55
  },
  "bland-ai": {
    "video_calling": 1
  },
  "dolby-io": {
    "video_streaming": 1,
    "realtime": 0.55,
    "video_calling": 0.55
  },
  "infobip-voice": {
    "video_calling": 1
  },
  "twilio-elastic-sip-trunking": {
    "video_calling": 1
  },
  "aircall": {
    "video_calling": 1
  },
  "vimeo-livestream": {
    "video_streaming": 1,
    "hosting": 0.55
  },
  "whereby-embedded": {
    "video_calling": 1
  },
  "dialpad": {
    "video_calling": 1
  },
  "kaltura": {
    "video_calling": 1
  },
  "api-video-live": {
    "video_streaming": 1
  },
  "bitmovin-player": {
    "analytics": 1,
    "video_calling": 0.55
  },
  "nice-cxone": {
    "video_calling": 1
  },
  "talkdesk": {
    "video_calling": 1
  },
  "videosdk": {
    "llm": 1,
    "video_calling": 0.55
  },
  "voximplant": {
    "hosting": 1,
    "video_calling": 0.55
  },
  "wowza": {
    "video_streaming": 1
  },
  "five9": {
    "video_calling": 1
  },
  "pipecat-cloud": {
    "llm": 1,
    "realtime": 0.55,
    "video_calling": 0.55
  },
  "ant-media-server": {
    "video_streaming": 1,
    "video_calling": 0.55
  },
  "krisp-sdk": {
    "video_calling": 1
  },
  "restream": {
    "video_calling": 1
  },
  "synthflow": {
    "video_calling": 1
  },
  "callrail": {
    "analytics": 1,
    "video_calling": 0.55
  },
  "livepeer-studio": {
    "video_streaming": 1
  },
  "theoplayer": {
    "video_calling": 1
  },
  "ultravox": {
    "realtime": 1,
    "speech_to_text": 0.55
  },
  "vocode": {
    "llm": 1,
    "video_calling": 0.55
  },
  "enablex": {
    "sms": 1,
    "video_calling": 0.55
  },
  "meeting-baas": {
    "speech_to_text": 1,
    "video_calling": 0.55
  },
  "flowroute": {
    "video_calling": 1
  },
  "didww": {
    "video_calling": 1
  },
  "zadarma": {
    "video_calling": 1
  }
};
