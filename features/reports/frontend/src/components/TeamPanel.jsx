/** The founding team, shown at the foot of the app.
 *  Photos live in public/assets/team; anyone without one falls back to
 *  initials on a coloured disc so the grid never shows a broken image. */

const LinkedInMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM3 9h4v12H3zM10 9h3.8v1.7h.05c.53-.95 1.83-1.95 3.76-1.95C21.4 8.75 22 11.1 22 14.2V21h-4v-6c0-1.43-.03-3.27-2-3.27-2 0-2.3 1.56-2.3 3.17V21h-4z" />
  </svg>
)

const TEAM = [
  {
    name: 'Abhishek Jyothi',
    role: 'Founder & CEO',
    bio: 'Sets the product vision and leads how ValWithProof turns raw ideas into evidence founders can act on.',
    photo: '/assets/team/abhishek-jyothi.jpg',
    initials: 'AJ',
    tint: 'linear-gradient(135deg,#000000,#000000)',
    linkedin: 'https://www.linkedin.com/in/abhishek-jyothi-624ab4293/',
  },
  {
    name: 'Jeshwanth Sampath',
    role: 'Co-Founder',
    bio: 'Works across product and platform, shaping how validation signals are captured and scored.',
    photo: null,
    initials: 'JS',
    tint: 'linear-gradient(135deg,#73D4D0,#000000)',
    linkedin: 'https://www.linkedin.com/in/jeshwanth-sampath-400281362/',
  },
  {
    name: 'Bhanu Prasad Mangalapally',
    role: 'Co-Founder',
    bio: 'Focused on the mentor network — how operators are sourced, matched, and kept engaged.',
    photo: '/assets/team/bhanu-prasad.jpg',
    initials: 'BM',
    tint: 'linear-gradient(135deg,#919DAB,#000000)',
    linkedin: 'https://www.linkedin.com/in/bhanu-prasad-mangalapally-514282362/',
  },
  {
    name: 'Harish Arabaka',
    role: 'Co-Founder',
    bio: 'Builds the systems behind real-time signal collection and keeps the pipeline fast and reliable.',
    photo: '/assets/team/harish-arabaka.jpg',
    initials: 'HA',
    tint: 'linear-gradient(135deg,#FFFFFF,#000000)',
    linkedin: 'https://www.linkedin.com/in/arabaka-harish888/',
  },
  {
    name: 'Chandra Reddy Gangasaani',
    role: 'Co-Founder',
    bio: 'Drives go-to-market and founder growth, getting ValWithProof in front of early teams.',
    photo: '/assets/team/chandra-reddy.jpg',
    initials: 'CG',
    tint: 'linear-gradient(135deg,#A2ACB8,#000000)',
    linkedin: 'https://www.linkedin.com/in/chandrareddygangasaani/',
  },
  {
    name: 'Lokesh Yadav',
    role: 'Co-Founder',
    bio: 'Owns design and the founder experience, from first click to reading the final report.',
    photo: '/assets/team/lokesh-yadav.jpg',
    initials: 'LY',
    tint: 'linear-gradient(135deg,#919DAB,#000000)',
    linkedin: 'https://www.linkedin.com/in/lokesh-yadav-1266a241b/',
  },
  {
    name: 'Pradeepreddy Kankanala',
    role: 'Co-Founder & Data Analyst',
    bio: 'Turns raw market and demand signals into the numbers behind every validation score.',
    photo: '/assets/team/pradeep-kankanala.jpg',
    initials: 'PK',
    tint: 'linear-gradient(135deg,#16B8B0,#000000)',
    linkedin: 'https://www.linkedin.com/in/pradeepreddy-kankanala-a0b467337/',
  },
]

function Avatar({ member }) {
  // A missing file should degrade to the initials disc, not an alt-text stub,
  // so the error handler swaps the node out rather than hiding it.
  if (!member.photo) {
    return (
      <div className="team-initials" style={{ background: member.tint }} aria-hidden="true">
        {member.initials}
      </div>
    )
  }
  return (
    <img
      className="team-avatar"
      src={member.photo}
      alt={member.name}
      loading="lazy"
      onError={(e) => {
        const el = e.currentTarget
        const disc = document.createElement('div')
        disc.className = 'team-initials'
        disc.style.background = member.tint
        disc.textContent = member.initials
        el.replaceWith(disc)
      }}
    />
  )
}

export default function TeamPanel() {
  return (
    <section className="team-section" id="team" aria-labelledby="team-heading">
      <p className="section-label" id="team-heading">The people behind ValWithProof</p>
      <p className="muted team-lead">
        A founding team building evidence-first validation for early-stage founders.
      </p>

      <div className="team-grid">
        {TEAM.map((m) => (
          <div className="card team-card" key={m.name}>
            <Avatar member={m} />
            <p className="team-name">{m.name}</p>
            <p className="team-role">{m.role}</p>
            <p className="team-bio">{m.bio}</p>
            <a
              className="team-li"
              href={m.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${m.name} on LinkedIn`}
            >
              <LinkedInMark />
              LinkedIn
            </a>
          </div>
        ))}
      </div>
    </section>
  )
}
