import type { Person } from './ledger';

export const categories = ['Food & drink', 'Transport', 'Stay', 'Groceries', 'Activities', 'Other'];
export const kinds = ['Travel', 'Home', 'Other'];
export const glyphFor = (kind: string) => (kind === 'Travel' ? '✈' : kind === 'Home' ? '⌂' : '✳');
const palette = ['#a8d9a6', '#ddba8f', '#c4a1d7', '#87bbc1', '#e0a3a3', '#b8c98d'];
export const colorFor = (id: number) => palette[Math.abs(id) % palette.length];
export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || '?';
export type Directory = Map<number, Person>;
