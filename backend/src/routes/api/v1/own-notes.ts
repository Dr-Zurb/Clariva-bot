/**
 * My notes routes. Mounted at /api/v1/doctors/me/own-notes.
 */

import express, { Router } from 'express';
import {
  appendNoteLinesHandler,
  createNotePageHandler,
  deleteNotePageHandler,
  getNotePageHandler,
  linkToNotePictureHandler,
  openOwnNotesHandler,
  saveNotePictureHandler,
  updateNotePageHandler,
} from '../../../controllers/own-note-controller';
import { authenticateToken } from '../../../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.post('/open', openOwnNotesHandler);
router.post('/pages', createNotePageHandler);
router.get('/pages/:id', getNotePageHandler);
router.patch('/pages/:id', updateNotePageHandler);
router.delete('/pages/:id', deleteNotePageHandler);
router.post('/pages/:id/lines', appendNoteLinesHandler);
router.put(
  '/pictures/:id',
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }),
  saveNotePictureHandler
);
router.get('/pictures/:id', linkToNotePictureHandler);

export default router;
