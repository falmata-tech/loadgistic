import { placeLocalName } from './place-labels.js';
import { normalizePlace } from './route-matching.js';
import {searchSupabasePlaces} from './repository/supabase.js';

/** @param {string} query @param {number} [limit] @param {'city'} [scope] */
export async function searchPlaces(query,limit=20,scope){
  const name=placeLocalName(query);
  return searchSupabasePlaces(name,normalizePlace(name),limit,scope);
}
