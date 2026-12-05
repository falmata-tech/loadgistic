import {getSupabaseDailyFeaturedTrucks} from './repository/supabase.js';

export async function getDailyFeaturedProviders(date,options){
  return getSupabaseDailyFeaturedTrucks(date,options);
}
