
import { supabase } from './supabase';

export async function testSupabaseConnection() {
  const { data, error } = await supabase
    .from('trips')
    .select('id')
    .limit(1);

  if (error) {
    console.log('Supabase connection failed:', error.message);
    return;
  }

  console.log('Supabase connection successful!', data);
}
