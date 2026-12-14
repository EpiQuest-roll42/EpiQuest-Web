export interface NoticeState {
  notice: string;
}

export function noticeState(notice: string): NoticeState {
  return { notice };
}

export function noticeFrom(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('notice' in state)) {
    return '';
  }
  return typeof state.notice === 'string' ? state.notice : '';
}
