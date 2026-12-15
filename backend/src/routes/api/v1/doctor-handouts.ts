/**
 * Handout library routes. Mounted at /api/v1/doctors/me/handouts.
 */

import { Router } from 'express';
import {
  createHandoutFolderHandler,
  createHandoutHandler,
  createHandoutUploadUrlHandler,
  getHandoutLibraryHandler,
  getHandoutLinkInfoHandler,
  moveHandoutsHandler,
  openHandoutHandler,
  removeHandoutsHandler,
  renameHandoutFolderHandler,
  renameHandoutHandler,
  replaceHandoutHandler,
  restoreHandoutsHandler,
} from '../../../controllers/doctor-handout-controller';
import { authenticateToken } from '../../../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.get('/', getHandoutLibraryHandler);
router.post('/upload-url', createHandoutUploadUrlHandler);
router.post('/link-info', getHandoutLinkInfoHandler);
router.post('/', createHandoutHandler);
router.post('/folders', createHandoutFolderHandler);
router.patch('/folders/:id', renameHandoutFolderHandler);
router.post('/move', moveHandoutsHandler);
router.post('/remove', removeHandoutsHandler);
router.post('/restore', restoreHandoutsHandler);
router.patch('/:id', renameHandoutHandler);
router.post('/:id/replace', replaceHandoutHandler);
router.get('/:id/open-url', openHandoutHandler);

export default router;
