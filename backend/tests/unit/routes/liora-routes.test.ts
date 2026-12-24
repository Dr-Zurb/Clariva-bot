import { describe, expect, it } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const route = readFileSync(resolve(__dirname, '../../../src/routes/api/v1/liora.ts'), 'utf8');
const index = readFileSync(resolve(__dirname, '../../../src/routes/api/v1/index.ts'), 'utf8');

describe('Halo Sense routes', () => {
  it('registers the doctor routes and does not opt staff or editors in', () => {
    expect(route).toContain("router.get('/status', authenticateToken, lioraStatus)");
    expect(route).toContain("router.post('/agreement', authenticateToken, lioraAgree)");
    expect(route).toContain("router.delete('/agreement', authenticateToken, lioraWithdraw)");
    expect(route).toContain("router.get('/profile', authenticateToken, lioraProfile)");
    expect(route).toContain("router.patch('/profile', authenticateToken, lioraProfileUpdate)");
    expect(route).toContain("router.delete('/profile', authenticateToken, lioraProfileClear)");
    expect(route).toContain(
      "router.post('/idea-titles', authenticateToken, requireSocialPlan, lioraAskLimiter, lioraIdeaTitles)"
    );
    expect(route).toContain("router.post('/ask', authenticateToken, lioraAskLimiter, lioraAsk)");
    expect(route).toContain("router.post('/ratings', authenticateToken, lioraRatingSet)");
    expect(route).toContain("router.delete('/ratings/:id', authenticateToken, lioraRatingClear)");
    expect(route).not.toContain('staffAllowed');
    expect(route).not.toContain('editorAllowed');
    expect(index).toContain("router.use('/liora', lioraRoutes)");
  });
});
