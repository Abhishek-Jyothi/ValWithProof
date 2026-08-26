/**
 * These fixtures are shaped exactly like the output of the existing
 * ValWithProof NLP extractor, so the demo exercises the real entry contract.
 */
export const SAMPLE_IDEAS = [
  {
    id: 'vet-booking',
    signals: {
      idea: 'A platform where pet owners can book veterinarians online.',
      problem: 'Pet owners call five clinics before finding one with an open slot, and no one has the pet history.',
      industry: 'Veterinary healthcare',
      users: ['Pet owner', 'Veterinarian', 'Clinic admin'],
      platform: ['web', 'mobile'],
      businessModel: 'commission',
      coreFeatures: ['appointment booking', 'video consultation', 'pet medical history', 'payments', 'reviews', 'chat']
    }
  },
  {
    id: 'freelance-marketplace',
    signals: {
      idea: 'A marketplace connecting small businesses with vetted freelance designers.',
      problem: 'Small businesses cannot tell good designers from bad ones and payments are risky on both sides.',
      industry: 'marketplace',
      users: ['Business owner', 'Freelancer', 'Moderator'],
      platform: ['web'],
      businessModel: 'commission',
      coreFeatures: ['listings', 'proposals', 'escrow', 'chat', 'reviews', 'portfolio images']
    }
  },
  {
    id: 'compliance-saas',
    signals: {
      idea: 'A workflow tool that helps operations teams track vendor compliance documents.',
      problem: 'Compliance documents live in email threads and expire without anyone noticing.',
      industry: 'saas',
      users: ['Operations manager', 'Vendor', 'Auditor'],
      platform: ['web', 'api'],
      businessModel: 'subscription',
      coreFeatures: ['document management', 'approvals', 'reminders', 'audit log', 'analytics', 'integrations']
    }
  },
  {
    id: 'exam-prep',
    signals: {
      idea: 'An exam preparation platform for engineering entrance aspirants with live classes.',
      problem: 'Students in tier-2 cities cannot access good teachers and have no way to measure readiness.',
      industry: 'education',
      users: ['Student', 'Teacher', 'Parent'],
      platform: ['mobile', 'web'],
      businessModel: 'subscription',
      coreFeatures: ['courses', 'live classes', 'quizzes', 'progress tracking', 'doubt chat', 'certificates']
    }
  },
  {
    id: 'tiffin-delivery',
    signals: {
      idea: 'A daily tiffin delivery app connecting home chefs with office workers.',
      problem: 'Office workers want home-cooked food but subscriptions are managed over WhatsApp with no tracking.',
      industry: 'food delivery',
      users: ['Customer', 'Home chef', 'Delivery partner'],
      platform: ['mobile'],
      businessModel: 'commission',
      coreFeatures: ['menu', 'subscription', 'delivery tracking', 'payments', 'ratings', 'maps']
    }
  },
  {
    id: 'handmade-store',
    signals: {
      idea: 'An online store for handmade home decor from local artisans.',
      problem: 'Artisans sell through resellers and lose most of the margin.',
      industry: 'ecommerce',
      users: ['Shopper', 'Artisan'],
      platform: ['web', 'mobile'],
      businessModel: 'transaction',
      coreFeatures: ['product catalog', 'cart', 'checkout', 'inventory', 'coupons', 'shipping']
    }
  },
  {
    id: 'expense-fintech',
    signals: {
      idea: 'An expense tracking app for freelancers that prepares quarterly tax summaries.',
      problem: 'Freelancers reconstruct a year of expenses the week before filing.',
      industry: 'fintech',
      users: ['Freelancer', 'Accountant'],
      platform: ['mobile', 'web'],
      businessModel: 'subscription',
      coreFeatures: ['expense tracking', 'ocr receipt scanning', 'reports', 'bank sync', 'reminders']
    }
  },
  {
    id: 'ai-research-copilot',
    signals: {
      idea: 'An AI copilot that summarises research papers and builds literature review drafts.',
      problem: 'Researchers spend weeks reading before they can write a single review section.',
      industry: 'ai tool',
      users: ['Researcher', 'Team lead'],
      platform: ['web'],
      businessModel: 'freemium',
      coreFeatures: ['ai generation', 'document upload', 'prompt library', 'export', 'collaboration']
    }
  },
  {
    id: 'salon-booking',
    signals: {
      idea: 'A booking platform for neighbourhood salons with slot management.',
      problem: 'Salons lose walk-ins to waiting time and cannot fill empty afternoon slots.',
      industry: 'booking',
      users: ['Guest', 'Salon owner', 'Stylist'],
      platform: ['mobile', 'web'],
      businessModel: 'commission',
      coreFeatures: ['booking', 'availability', 'reminders', 'payments', 'reviews', 'offers']
    }
  },
  {
    id: 'home-services',
    signals: {
      idea: 'An on-demand app to book verified electricians and plumbers in Hyderabad.',
      problem: 'Finding a trustworthy technician relies on word of mouth and prices are unpredictable.',
      industry: 'on demand services',
      users: ['Customer', 'Technician', 'Support agent'],
      platform: ['mobile'],
      businessModel: 'commission',
      coreFeatures: ['service request', 'live tracking', 'payments', 'background checks', 'ratings', 'job checklist']
    }
  },
  {
    id: 'campus-community',
    signals: {
      idea: 'A community platform where college students share projects and find teammates.',
      problem: 'Students never find out who else on campus is building something similar.',
      industry: 'social network',
      users: ['Student', 'Club lead', 'Moderator'],
      platform: ['web', 'mobile'],
      businessModel: 'advertising',
      coreFeatures: ['feed', 'groups', 'profiles', 'matching', 'events', 'notifications']
    }
  },
  {
    id: 'thin-input',
    signals: {
      idea: 'An app for farmers.',
      users: ['Farmer'],
      coreFeatures: []
    }
  }
];
