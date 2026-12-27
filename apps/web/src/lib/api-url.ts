/** Address of the API: pages, pictures and the live connection use it. */
export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4200';

export const imageUrl = (id: string) => `${API_URL}/api/images/${id}`;
