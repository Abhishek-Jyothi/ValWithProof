/* A test mentor, past onboarding.

   Since Sept 2026 a mentor's console opens only after two required steps:
   a complete profile (photo, role, company, LinkedIn, bio, an area of
   advice) and a Meet link in Session setup. UI tests that are about
   something else call this after registering, over the mentor's own
   session, so those two screens are not what they end up measuring. */
export const TEST_PHOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

export async function readyMentor(request, base, mentorId, { meetLink = true, extra = {} } = {}) {
  if (!mentorId) return null;
  return request.patch(`${base}/api/mentors/${mentorId}`, {
    data: {
      photo: TEST_PHOTO,
      occupation: 'Operator', company: 'TestCo', linkedin: 'linkedin.com/in/test-mentor',
      bio: 'Built and scaled a product business.', expertise: ['Growth'],
      ...(meetLink ? { meetLink: 'https://meet.google.com/abc-defg-hij' } : {}),
      ...extra,
    },
  });
}
