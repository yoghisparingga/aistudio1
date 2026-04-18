/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface HistoryItem {
  id: number;
  type: string;
  input: string;
  output: string;
  metadata: string;
  timestamp: string;
}

export const db = {
  async getHistory(type?: string): Promise<HistoryItem[]> {
    const url = type ? `/api/history?type=${type}` : '/api/history';
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch history');
    return res.json();
  },

  async addHistory(type: string, input: string, output: string, metadata: any = {}) {
    const res = await fetch('/api/history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, input, output, metadata }),
    });
    if (!res.ok) throw new Error('Failed to add history');
    return res.json();
  },

  async deleteHistory(id: number) {
    const res = await fetch(`/api/history/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete history');
    return res.json();
  },

  async getSettings(): Promise<Record<string, string>> {
    const res = await fetch('/api/settings');
    if (!res.ok) throw new Error('Failed to fetch settings');
    return res.json();
  },

  async saveSetting(key: string, value: string) {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
    });
    if (!res.ok) throw new Error('Failed to save setting');
    return res.json();
  }
};
