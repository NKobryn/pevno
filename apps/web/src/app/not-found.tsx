import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function NotFound() {
  return (
    <main className="container-page py-6">
      <Logo />
      <h1 className="mt-20 text-3xl font-bold sm:text-5xl">
        Такої сторінки немає
      </h1>
      <p className="mt-4 max-w-lg text-lg text-mist">
        Можливо, вікторину видалено або вона належить іншому автору.
      </p>
      <Link href="/quizzes" className="mt-8 btn-main">
        До моїх вікторин
      </Link>
    </main>
  );
}
