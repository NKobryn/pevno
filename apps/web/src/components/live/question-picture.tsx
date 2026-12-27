import Image from 'next/image';
import { imageUrl } from '@/lib/api-url';

export function QuestionPicture({
  imageId,
  className = '',
}: {
  imageId: string | null;
  className?: string;
}) {
  if (!imageId) return null;
  return (
    <Image
      src={imageUrl(imageId)}
      alt="Картинка до питання"
      width={1200}
      height={675}
      unoptimized
      loading="eager"
      className={`w-auto max-w-full rounded-xl object-contain ${className}`}
    />
  );
}
