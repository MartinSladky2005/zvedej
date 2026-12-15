import { describe, expect, it } from '@jest/globals';
import { categoryForBodyweight } from '../src/lib/categories';

describe('categoryForBodyweight', () => {
  it('84 kg muž → 85 kg', () => expect(categoryForBodyweight('M', 'SENIOR', 84)).toBe('85'));
  it('přesně na hranici zůstává v kategorii', () => expect(categoryForBodyweight('M', 'SENIOR', 85)).toBe('85'));
  it('těsně nad hranicí → další kategorie', () => expect(categoryForBodyweight('M', 'SENIOR', 85.1)).toBe('95'));
  it('nad nejvyšší → plusová', () => expect(categoryForBodyweight('M', 'SENIOR', 130)).toBe('+110'));
  it('ženy 60 kg → 61 kg', () => expect(categoryForBodyweight('F', 'SENIOR', 60)).toBe('61'));
});

it('dorost má vlastní kategorie: 84 kg → 85 kg, 96 kg → +95', () => {
  expect(categoryForBodyweight('M', 'U17', 84)).toBe('85');
  expect(categoryForBodyweight('M', 'U17', 96)).toBe('+95');
});
