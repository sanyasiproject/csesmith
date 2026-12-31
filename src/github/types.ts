import type { PdfScope } from '../pdf/scope';

export interface Solution {
  taskId: string;
  taskName: string;
  section: string;
  language: string;
  submissionId: string;
  code: string;
}

export interface PushRequest {
  type: 'push';
  solution: Solution;
}

export interface CheckRequest {
  type: 'check';
}

export interface SettingsRequest {
  type: 'open-settings';
}

export interface PdfRequest {
  type: 'open-pdf';
  scope: PdfScope;
}

export type BackgroundRequest = PushRequest | CheckRequest | SettingsRequest | PdfRequest;

export type BackgroundReply = { ok: true; url: string } | { ok: false; error: string };
