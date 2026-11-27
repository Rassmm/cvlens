import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Tailwind CSS sınıflarını koşullu olarak birleştirir ve çakışmaları çözer */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
