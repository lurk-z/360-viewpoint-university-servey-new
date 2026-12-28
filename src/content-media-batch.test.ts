import { describe, expect, it, vi } from 'vitest';
import { addGalleryMedia, CONTENT_MEDIA_GALLERY_LIMIT, contentMediaFileError, gallerySlotsAvailable, uploadMediaItem } from './content-media-batch';

describe('batch media uploads', () => {
  it('accepts Thai names and applies the 15 MB limit to each file', () => {
    const file = { name: 'รูปอาคาร.png', size: 15 * 1024 * 1024, type: 'image/png' };
    expect(contentMediaFileError(file)).toBeUndefined();
    expect(contentMediaFileError({ ...file, size: file.size + 1 })).toBe('ไฟล์ใหญ่เกิน 15 MB');
    expect(contentMediaFileError({ ...file, size: 0 })).toBeDefined();
    expect(contentMediaFileError({ ...file, type: 'image/gif' })).toBeDefined();
    expect(contentMediaFileError({ ...file, name: 'invalid/name.png' })).toBeDefined();
  });

  it('retries the name with the same object path without uploading a second time', async () => {
    const upload = vi.fn().mockResolvedValue({ path: 'file.png' });
    const saveName = vi.fn()
      .mockRejectedValueOnce(new Error('Disconnected'))
      .mockResolvedValueOnce({ status: 'success', message: 'Saved' });
    const first = await uploadMediaItem(undefined, upload, saveName);
    expect(first).toMatchObject({ state: 'name-failed', uploadedPath: 'file.png' });
    if (first.state !== 'name-failed') throw new Error('Missing path to retry');
    expect(await uploadMediaItem(first.uploadedPath, upload, saveName)).toEqual({ state: 'done', uploadedPath: 'file.png' });
    expect(upload).toHaveBeenCalledTimes(1);
    expect(saveName.mock.calls).toEqual([['file.png'], ['file.png']]);
  });

  it('does not try to save a name if the upload was denied or failed', async () => {
    const saveName = vi.fn();
    const upload = vi.fn().mockResolvedValueOnce({ error: 'Denied' }).mockRejectedValueOnce(new Error('Network'));
    expect(await uploadMediaItem(undefined, upload, saveName)).toEqual({ state: 'failed', message: 'Denied' });
    expect(await uploadMediaItem(undefined, upload, saveName)).toMatchObject({ state: 'failed' });
    expect(saveName).not.toHaveBeenCalled();
  });
});

const galleryRow = (src: string) => ({ key: src || 'blank', src, altTh: '', altEn: '', captionTh: '', captionEn: '' });

describe('batch gallery selection', () => {
  it('fills untouched rows without overwriting typed captions and skips repeated URLs', () => {
    const existing = galleryRow('/same.jpg');
    const edited = { ...galleryRow(''), key: 'edited', captionTh: 'คำบรรยายที่พิมพ์ไว้' };
    const blank = galleryRow('');
    const result = addGalleryMedia([existing, edited, blank],
      ['/same.jpg', '/new.jpg', ' /new.jpg ', '/next.jpg'], galleryRow);
    expect(result).toEqual([existing, edited, { ...blank, src: '/new.jpg' }, galleryRow('/next.jpg')]);
  });

  it('does not exceed the gallery limit, even with an existing blank row', () => {
    const existing = Array.from({ length: CONTENT_MEDIA_GALLERY_LIMIT - 1 }, (_, index) => galleryRow(`/image-${index}.jpg`));
    const rows = [...existing, galleryRow('')];
    expect(gallerySlotsAvailable(rows)).toBe(1);
    const next = addGalleryMedia(rows, ['/one.jpg', '/two.jpg'], galleryRow);
    expect(next).toHaveLength(CONTENT_MEDIA_GALLERY_LIMIT);
    expect(next.at(-1)?.src).toBe('/one.jpg');
    expect(addGalleryMedia(next, ['/two.jpg'], galleryRow)).toBe(next);
  });
});
