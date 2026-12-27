import { describe, expect, it } from 'vitest';
import { canEdit, canPublish, manualState, platforms, validateContent } from '@/lib/social/platforms';

describe('ACTES publishing rules', () => {
  it('allows admins to publish', () => expect(canPublish(['admin'])).toBe(true));
  it('allows publishers to publish', () => expect(canPublish(['publisher'])).toBe(true));
  it('does not allow editors to publish', () => expect(canPublish(['editor'])).toBe(false));
  it('allows editors to save content', () => expect(canEdit(['editor'])).toBe(true));
  it('does not grant unidentified visitors edit permission', () => expect(canEdit([])).toBe(false));
  it('keeps manual sharing pending, not published', () => expect(manualState()).toBe('manual_pending'));
  it('uses manual sharing for WhatsApp status and channels', () => expect(platforms.find(p => p.id === 'whatsapp')?.mode).toBe('manual'));
  it('keeps internal TikTok publishing manual', () => expect(platforms.find(p => p.id === 'tiktok')?.mode).toBe('manual'));
  it('rejects images as a YouTube video', () => expect(validateContent('Video', ['youtube'], 1, 0)).toContain('يوتيوب يحتاج ملف فيديو.'));
  it('accepts a real video for YouTube', () => expect(validateContent('Video', ['youtube'], 1, 1)).toEqual([]));
  it('rejects text-only Instagram content', () => expect(validateContent('Text', ['instagram'], 0)).toContain('إنستغرام يحتاج صورة أو فيديو.'));
});
