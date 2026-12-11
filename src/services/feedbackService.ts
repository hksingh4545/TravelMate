import { getAuthenticatedUserId } from '@/services/dataService';
import { supabase } from '@/lib/supabase';

export type UserFeedbackInput = {
  email: string;
  feedback: string;
};

export async function submitUserFeedback(input: UserFeedbackInput): Promise<void> {
  const userId = await getAuthenticatedUserId();
  const { error } = await supabase.from('user_feedback').insert({
    user_id: userId,
    email: input.email.trim(),
    feedback: input.feedback.trim(),
  });

  if (error) throw error;
}
