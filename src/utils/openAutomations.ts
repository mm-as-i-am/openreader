import { router } from 'expo-router';
import type { AutomationWithTags } from '@/db/automations';

export function openMatchingAutomations(matches: AutomationWithTags[]): void {
  if (matches.length === 1) {
    router.push({ pathname: '/automations', params: { id: String(matches[0].id) } });
    return;
  }
  router.push('/automations');
}

export function tagAutomationWarningKey(
  bulk: boolean,
  matchCount: number
):
  | 'deleteTagAutomationWarning'
  | 'deleteTagAutomationsWarning'
  | 'deleteTagsAutomationWarning'
  | 'deleteTagsAutomationsWarning' {
  if (bulk) {
    return matchCount === 1 ? 'deleteTagsAutomationWarning' : 'deleteTagsAutomationsWarning';
  }
  return matchCount === 1 ? 'deleteTagAutomationWarning' : 'deleteTagAutomationsWarning';
}
