import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuthService, type SignedIn } from '../src/auth/auth.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './utils/create-test-app.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const question = {
  text: '2 + 2?',
  options: ['3', '4'],
  right: 1,
  seconds: 20,
  explanation: '',
  imageId: null as string | null,
};

describe('Quizzes', () => {
  let app: INestApplication;
  let auth: AuthService;
  const created: string[] = [];

  const enter = async (): Promise<SignedIn> => {
    const { body } = await request(app.getHttpServer())
      .post('/api/auth/guest')
      .expect(201);
    created.push(body.user.id);
    return body;
  };
  const call = (
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    token: string,
  ) =>
    request(app.getHttpServer())
      [method](`/api${path}`)
      .set('Authorization', `Bearer ${token}`);
  const create = async (token: string, sample = false): Promise<string> =>
    (await call('post', '/quizzes', token).send({ sample }).expect(201)).body
      .id;

  beforeAll(async () => {
    app = await createTestApp();
    auth = app.get(AuthService);
  });
  afterAll(async () => {
    await app
      .get(PrismaService)
      .user.deleteMany({ where: { id: { in: created } } });
    await app.close();
  });

  it('needs a session', async () => {
    await request(app.getHttpServer()).get('/api/quizzes').expect(401);
    await call('get', '/quizzes', 'made-up').expect(401);
  });

  it('saves a quiz in the order it was sent, drafts included', async () => {
    const { token } = await enter();
    const id = await create(token);
    const questions = [question, { ...question, text: '', right: null }];
    await call('put', `/quizzes/${id}`, token)
      .send({ version: 1, title: ' Math ', questions })
      .expect(200, { version: 2 });
    await call('put', `/quizzes/${id}`, token)
      .send({ version: 2, title: 'Math', questions: questions.toReversed() })
      .expect(200, { version: 3 });

    const { body } = await call('get', `/quizzes/${id}`, token).expect(200);
    expect(body).toMatchObject({ title: 'Math', version: 3 });
    expect(body.questions.map((q: { text: string }) => q.text)).toEqual([
      '',
      '2 + 2?',
    ]);
    const list = await call('get', '/quizzes', token).expect(200);
    expect(list.body).toMatchObject([{ id, questionCount: 2, unfinished: 1 }]);
  });

  it('does not let an old tab overwrite newer work', async () => {
    const { token } = await enter();
    const id = await create(token);
    const save = (title: string) =>
      call('put', `/quizzes/${id}`, token).send({
        version: 1,
        title,
        questions: [],
      });
    const statuses = (await Promise.all([save('a'), save('b')])).map(
      ({ status }) => status,
    );
    expect(statuses.toSorted((a, b) => a - b)).toEqual([200, 409]);
  });

  it('rejects a right answer that does not exist', async () => {
    const { token } = await enter();
    const id = await create(token);
    await call('put', `/quizzes/${id}`, token)
      .send({ version: 1, title: '', questions: [{ ...question, right: 2 }] })
      .expect(400);
  });

  it('hides quizzes and pictures from other authors', async () => {
    const [owner, other] = [await enter(), await enter()];
    const id = await create(owner.token, true);
    const body = { version: 1, title: 'x', questions: [] };
    await call('get', `/quizzes/${id}`, other.token).expect(404);
    await call('put', `/quizzes/${id}`, other.token).send(body).expect(404);
    await call('delete', `/quizzes/${id}`, other.token).expect(404);

    const image = await call('post', '/images', owner.token)
      .type('image/png')
      .send(PNG)
      .expect(201);
    const stolen = { ...question, imageId: image.body.id };
    const own = await create(other.token);
    await call('put', `/quizzes/${own}`, other.token)
      .send({ ...body, questions: [stolen] })
      .expect(400);
    await call('delete', `/quizzes/${id}`, owner.token).expect(204);
  });

  it('serves pictures to players and refuses other files', async () => {
    const { token } = await enter();
    const { body } = await call('post', '/images', token)
      .type('image/png')
      .send(PNG)
      .expect(201);
    const image = await request(app.getHttpServer())
      .get(`/api/images/${body.id}`)
      .expect(200)
      .expect('Content-Type', 'image/png');
    expect(Buffer.compare(image.body, PNG)).toBe(0);
    await call('post', '/images', token)
      .type('image/png')
      .send(Buffer.from('<svg onload="alert(1)">'))
      .expect(400);
  });

  it('keeps the work of a guest who signs in, new or known', async () => {
    const id = crypto.randomUUID();
    const person = {
      provider: 'github' as const,
      providerId: id,
      email: `${id}@example.com`,
      name: 'Test',
    };
    const guest = await enter();
    const first = await create(guest.token);
    const signedIn = await auth.enterWith(person, guest.token);
    expect(signedIn.user).toEqual({
      id: guest.user.id,
      name: 'Test',
      isGuest: false,
    });

    const again = await enter();
    const second = await create(again.token);
    const google = { ...person, provider: 'google' as const };
    const { token, user } = await auth.enterWith(google, again.token);
    expect(user.id).toBe(guest.user.id);
    const { body } = await call('get', '/quizzes', token).expect(200);
    expect(body.map((quiz: { id: string }) => quiz.id).sort()).toEqual(
      [first, second].sort(),
    );
    await call('get', '/me', again.token).expect(401);
  });

  it('ends the session on sign-out', async () => {
    const { token } = await enter();
    await call('post', '/auth/logout', token).expect(204);
    await call('get', '/me', token).expect(401);
  });
});
