/**
 * Social cards (soc-03, soc-05).
 * Mounted at /api/v1/social/cards
 */

import { Router } from 'express';
import { authenticateToken } from '../../../middleware/auth';
import { requireSocialPlanToChange } from '../../../middleware/require-social-plan';
import {
  addSocialCardFrameHandler,
  addSocialCardScrapHandler,
  attachSocialCardFileHandler,
  createSocialCardFileUploadHandler,
  createSocialCardHandler,
  createSocialCardUploadHandler,
  deleteSocialCardHandler,
  duplicateSocialCardHandler,
  emptySocialBinHandler,
  getRegistrationLineHandler,
  getSocialCardFileUrlHandler,
  getSocialCardFrameUrlHandler,
  getSocialCardScrapUrlHandler,
  listBinnedSocialCardsHandler,
  listSocialCardsHandler,
  purgeBinnedSocialCardHandler,
  removeSocialCardFileHandler,
  removeSocialCardFrameHandler,
  orderSocialCardFramesHandler,
  removeSocialCardScrapHandler,
  restoreSocialCardHandler,
  reuseSocialCardHandler,
  updateSocialCardHandler,
  listSocialCardTurnsHandler,
  markSocialCardReadHandler,
  addSocialCardTurnHandler,
  updateSocialCardFrameMarksHandler,
  listSocialCardChangesHandler,
  addSocialCardChangeHandler,
  patchSocialCardChangeHandler,
  removeSocialCardChangeHandler,
  sendSocialCardRoundHandler,
  listSocialCardTimelineHandler,
} from '../../../controllers/social-card-controller';

const router = Router();

router.use(authenticateToken, requireSocialPlanToChange);

router.get('/', listSocialCardsHandler);
router.get('/registration-line', getRegistrationLineHandler);
router.get('/bin', listBinnedSocialCardsHandler);
router.delete('/bin', emptySocialBinHandler);
router.delete('/bin/:id', purgeBinnedSocialCardHandler);
router.post('/uploads', createSocialCardUploadHandler);
router.post('/', createSocialCardHandler);
router.post('/:id/file/upload', createSocialCardFileUploadHandler);
router.post('/:id/frames', addSocialCardFrameHandler);
router.put('/:id/frames/order', orderSocialCardFramesHandler);
router.get('/:id/frames/:frameId', getSocialCardFrameUrlHandler);
router.delete('/:id/frames/:frameId', removeSocialCardFrameHandler);
router.post('/:id/scraps', addSocialCardScrapHandler);
router.get('/:id/scraps/:scrapId', getSocialCardScrapUrlHandler);
router.delete('/:id/scraps/:scrapId', removeSocialCardScrapHandler);
router.post('/:id/file', attachSocialCardFileHandler);
router.get('/:id/file', getSocialCardFileUrlHandler);
router.delete('/:id/file', removeSocialCardFileHandler);
router.post('/:id/reuse', reuseSocialCardHandler);
router.post('/:id/restore', restoreSocialCardHandler);
router.post('/:id/duplicate', duplicateSocialCardHandler);
router.get('/:id/turns', listSocialCardTurnsHandler);
router.post('/:id/turns', addSocialCardTurnHandler);
router.patch('/:id/turns/:turnId', updateSocialCardFrameMarksHandler);
router.get('/:id/changes', listSocialCardChangesHandler);
router.post('/:id/changes', addSocialCardChangeHandler);
router.patch('/:id/changes/:changeId', patchSocialCardChangeHandler);
router.delete('/:id/changes/:changeId', removeSocialCardChangeHandler);
router.post('/:id/rounds', sendSocialCardRoundHandler);
router.get('/:id/timeline', listSocialCardTimelineHandler);
router.post('/:id/read', markSocialCardReadHandler);
router.patch('/:id', updateSocialCardHandler);
router.delete('/:id', deleteSocialCardHandler);

export default router;
