import { isGoogleIdentityConfigured, promptGoogleIdToken } from '@utils/googleIdentity';

describe('googleIdentity (non-web stub)', () => {
  it('reports GIS as never configured', () => {
    expect(isGoogleIdentityConfigured()).toBe(false);
  });

  it('resolves null from promptGoogleIdToken', async () => {
    await expect(promptGoogleIdToken()).resolves.toBeNull();
  });
});
