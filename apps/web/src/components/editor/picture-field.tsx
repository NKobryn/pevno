'use client';

import { ImagePlus } from 'lucide-react';
import Image from 'next/image';
import { type ChangeEvent, useRef, useState, useTransition } from 'react';
import { uploadImage } from '@/actions/quizzes';
import { imageUrl } from '@/lib/api-url';
import { shrinkImage } from '@/lib/shrink-image';

export function PictureField({
  imageId,
  onChange,
}: {
  imageId: string | null;
  onChange: (imageId: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState('');

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // the same file can be chosen again
    if (!file) return;
    startTransition(async () => {
      setError('');
      const picture = await shrinkImage(file).catch(() => null);
      if (!picture) {
        setError('Не вдалося відкрити картинку. Підійдуть JPG, PNG і WebP.');
        return;
      }
      const body = new FormData();
      body.set('image', picture);
      const image = await uploadImage(body).catch(() => null);
      if (image) onChange(image.id);
      else setError('Не вдалося завантажити картинку. Спробуй ще раз.');
    });
  };

  return (
    <div className="mt-4">
      {imageId && (
        <Image
          src={imageUrl(imageId)}
          alt="Картинка до питання"
          width={1200}
          height={675}
          unoptimized
          className="mb-3 max-h-72 w-auto max-w-full rounded-xl object-contain"
        />
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Картинка до питання"
        onChange={choose}
        className="hidden"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => input.current?.click()}
          className="btn-card"
        >
          <ImagePlus className="size-5" aria-hidden="true" />
          {isPending
            ? 'Завантажую…'
            : imageId
              ? 'Замінити картинку'
              : 'Додати картинку'}
        </button>
        {imageId && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="btn min-h-11 px-4 hover:bg-ink/8"
          >
            Прибрати
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
