'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ContentImage } from '../../src/content';
import { createBrowserId } from '../../src/browser-id';
import { addGalleryMedia, CONTENT_MEDIA_GALLERY_LIMIT, gallerySlotsAvailable } from '../../src/content-media-batch';
import { contentMediaNameLabels, contentMediaSearchKey, matchesContentMediaName, type ContentMediaFile } from '../../src/content-media-names';

interface EditableImage {
  readonly key: string;
  readonly src: string;
  readonly altTh: string;
  readonly altEn: string;
  readonly captionTh: string;
  readonly captionEn: string;
}

export type AdminMediaOption = ContentMediaFile;

function editableImage(image?: ContentImage): EditableImage {
  return {
    key: createBrowserId(),
    src: image?.src ?? '',
    altTh: image?.alt.th ?? '',
    altEn: image?.alt.en ?? '',
    captionTh: image?.caption?.th ?? '',
    captionEn: image?.caption?.en ?? ''
  };
}

function MediaPicker({ media, labels, selectedUrl, onSelect }: {
  readonly media: readonly AdminMediaOption[];
  readonly labels: ReadonlyMap<string, string>;
  readonly selectedUrl: string;
  readonly onSelect: (url: string) => void;
}) {
  const [query, setQuery] = useState('');
  const keyword = contentMediaSearchKey(query);
  const matches = keyword ? media.filter((item) => matchesContentMediaName(item, keyword)) : media;
  const selectedFile = media.find((item) => item.publicUrl === selectedUrl);
  return <div className="admin-gallery-fields__media">
    <label>
      <span>ค้นหาชื่อรูป</span>
      <input type="search" placeholder="ชื่อไฟล์เดิมหรือชื่อแสดงผล" value={query} onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
    </label>
    <label>
      <span>เลือกจาก Media Library</span>
      <select value={matches.some((item) => item.publicUrl === selectedUrl) ? selectedUrl : ''} disabled={!matches.length} onChange={(event) => {
        if (event.target.value) onSelect(event.target.value);
      }}>
        <option value="">{matches.length ? 'เลือกรูป…' : 'ไม่พบรูปตามคำค้น'}</option>
        {matches.map((item) => <option value={item.publicUrl} key={item.objectId}>{labels.get(item.objectId)}</option>)}
      </select>
    </label>
    {selectedFile && <small className="admin-media-original">รูปที่เลือก: <bdi>{labels.get(selectedFile.objectId) ?? selectedFile.name}</bdi></small>}
    {keyword && <small role="status">{matches.length ? `พบ ${matches.length} รูป` : 'ไม่พบรูปตามคำค้น'}</small>}
  </div>;
}

function BatchMediaPicker({ media, labels, added, slots, onAdd }: {
  readonly media: readonly AdminMediaOption[];
  readonly labels: ReadonlyMap<string, string>;
  readonly added: ReadonlySet<string>;
  readonly slots: number;
  readonly onAdd: (urls: readonly string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState('');
  const keyword = contentMediaSearchKey(query);
  const matches = open ? (keyword ? media.filter((item) => matchesContentMediaName(item, keyword)) : media) : [];
  const selectedUrls = [...selected].filter((url) => !added.has(url));
  const remaining = Math.max(0, slots - selectedUrls.length);
  return <details className="admin-gallery-fields__batch" onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>เลือกรูปหลายใบจากคลัง</summary>
    {open && <div className="admin-gallery-fields__batch-body">
      <label>
        <span>ค้นหาชื่อรูปสำหรับเลือกหลายใบ</span>
        <input type="search" placeholder="ชื่อไฟล์เดิมหรือชื่อแสดงผล" value={query} onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }} />
      </label>
      <p role="status">พบ {matches.length} รูป · เลือกแล้ว {selectedUrls.length} รูป · เลือกได้อีก {remaining} รูป</p>
      {slots === 0 && <p>รายการนี้เต็มแล้ว ต้องนำรูปออกก่อนเพิ่มรูปใหม่</p>}
      {matches.length > 0 && <ul className="admin-gallery-fields__batch-list">
        {matches.map((item) => {
          const alreadyAdded = added.has(item.publicUrl);
          const checked = selected.has(item.publicUrl) && !alreadyAdded;
          return <li key={item.objectId}>
            <label>
              <input type="checkbox" checked={checked} disabled={alreadyAdded || (!checked && remaining === 0)}
                onChange={(event) => {
                  const enabled = event.currentTarget.checked;
                  setSelected((current) => {
                    const next = new Set(current);
                    if (enabled) next.add(item.publicUrl);
                    else next.delete(item.publicUrl);
                    return next;
                  });
                  setNotice('');
                }} />
              <span><bdi>{labels.get(item.objectId) ?? item.name}</bdi>{alreadyAdded ? ' (เพิ่มแล้ว)' : ''}</span>
            </label>
          </li>;
        })}
      </ul>}
      <button type="button" className="admin-button admin-button--secondary"
        disabled={!selectedUrls.length || selectedUrls.length > slots} onClick={() => {
          onAdd(selectedUrls);
          setNotice(`เพิ่ม ${selectedUrls.length} รูปแล้ว กรุณากรอกคำอธิบายรูปภาษาไทยและอังกฤษก่อนบันทึก`);
          setSelected(new Set());
        }}>เพิ่มรูปที่เลือก ({selectedUrls.length})</button>
      {notice && <p role="status">{notice}</p>}
    </div>}
  </details>;
}

export default function AdminImageGalleryFields({
  images,
  media = [],
  required = true
}: {
  readonly images: readonly ContentImage[];
  readonly media?: readonly AdminMediaOption[];
  readonly required?: boolean;
}) {
  const [rows, setRows] = useState<readonly EditableImage[]>(() => (
    images.length ? images.map(editableImage) : required ? [editableImage()] : []
  ));
  const fieldsetRef = useRef<HTMLFieldSetElement>(null);
  const batchEdit = useRef(false);
  const mediaLabels = useMemo(() => contentMediaNameLabels(media), [media]);
  const addedUrls = useMemo(() => new Set(rows.map((row) => row.src.trim())), [rows]);
  useEffect(() => {
    if (!batchEdit.current) return;
    batchEdit.current = false;
    // Let the form's draft recovery capture the new inputs after React commits them.
    fieldsetRef.current?.querySelector('[name="imageSrc"]')?.dispatchEvent(new Event('input', { bubbles: true }));
  }, [rows]);
  const update = (key: string, values: Partial<Omit<EditableImage, 'key'>>): void => {
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...values } : row));
  };

  return (
    <fieldset ref={fieldsetRef} className="admin-gallery-fields">
      <legend>รูปภาพ</legend>
      <p>เลือกจาก Media Library หรือวาง URL โดยตรง รองรับสูงสุด {CONTENT_MEDIA_GALLERY_LIMIT} รูป · <a href="/admin/media">อัปโหลดรูปใหม่</a></p>
      {media.length > 0 && <BatchMediaPicker media={media} labels={mediaLabels} added={addedUrls} slots={gallerySlotsAvailable(rows)} onAdd={(urls) => {
        batchEdit.current = true;
        const nextRows = new Map(urls.map((url) => [url, { ...editableImage(), src: url }]));
        setRows((current) => addGalleryMedia(current, urls, (src) => nextRows.get(src)!));
      }} />}
      {rows.map((row, index) => (
        <article key={row.key}>
          <header><strong>รูปที่ {index + 1}</strong>{rows.length > 1 ? (
            <button type="button" className="admin-button admin-button--danger" onClick={() => {
              setRows((current) => current.filter((item) => item.key !== row.key));
            }}>ลบรูปนี้</button>
          ) : null}</header>
          {media.length ? (
            <MediaPicker media={media} labels={mediaLabels} selectedUrl={row.src} onSelect={(src) => update(row.key, { src })} />
          ) : null}
          {row.src ? <img className="admin-gallery-fields__preview" src={row.src} alt="" loading="lazy" decoding="async" /> : null}
          <label><span>URL รูปภาพ</span><input name="imageSrc" type="text" value={row.src} onChange={(event) => update(row.key, { src: event.target.value })} required={required || rows.length > 0} /></label>
          <label><span>คำอธิบายรูป (ไทย)</span><input name="imageAltTh" value={row.altTh} onChange={(event) => update(row.key, { altTh: event.target.value })} required={required || rows.length > 0} /></label>
          <label><span>Image description (English)</span><input name="imageAltEn" value={row.altEn} onChange={(event) => update(row.key, { altEn: event.target.value })} required={required || rows.length > 0} /></label>
          <label><span>คำบรรยายใต้ภาพ (ไทย)</span><input name="imageCaptionTh" value={row.captionTh} onChange={(event) => update(row.key, { captionTh: event.target.value })} /></label>
          <label><span>Caption (English)</span><input name="imageCaptionEn" value={row.captionEn} onChange={(event) => update(row.key, { captionEn: event.target.value })} /></label>
        </article>
      ))}
      {rows.length < CONTENT_MEDIA_GALLERY_LIMIT ? (
        <button type="button" className="admin-button admin-button--secondary" onClick={() => {
          setRows((current) => [...current, editableImage()]);
        }}>+ เพิ่มรูป</button>
      ) : null}
    </fieldset>
  );
}
