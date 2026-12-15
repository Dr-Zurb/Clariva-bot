import { z } from 'zod';
import { PRESCRIPTION_HANDOUTS_MAX } from '../services/prescription-handout-service';

export const handoutIdsSchema = z.array(z.string().uuid()).min(1).max(PRESCRIPTION_HANDOUTS_MAX);

/** Ids in an address: "id,id". */
export const handoutIdListSchema = z
  .string()
  .transform((list) => list.split(','))
  .pipe(handoutIdsSchema);
