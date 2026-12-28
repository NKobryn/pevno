import 'server-only';
import type { GameReport, ResultSummary } from '@pevno/contract';
import { api } from './api';
import { orNull } from './game';

export const getResults = (token: string) =>
  api<ResultSummary[]>('/results', { token });

export const getResult = (id: string, token: string) =>
  orNull(
    api<ResultSummary & { report: GameReport }>(
      `/results/${encodeURIComponent(id)}`,
      { token },
    ),
  );
