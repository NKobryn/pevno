// Plays a whole game with many players at once against a running API and
// measures what a person would feel: `npm run load -- 100`.
import { io } from 'socket.io-client';

const API = process.env.API ?? 'http://localhost:4200';
const COUNT = Number(process.argv[2] ?? 100);
const STAKES = ['guess', 'think', 'sure'];
const POINTS = { guess: [0, 50], think: [-30, 80], sure: [-100, 100] };

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const report = (label, times) => {
  const sorted = times.toSorted((a, b) => a - b);
  const at = (part) => Math.round(sorted[Math.ceil(sorted.length * part) - 1]);
  console.log(
    `${label.padEnd(34)} half ${at(0.5)} ms   95% ${at(0.95)} ms   slowest ${at(1)} ms`,
  );
};
const check = (isTrue, message) => {
  if (!isTrue) throw new Error(message);
};

let token;
async function call(method, path, body) {
  const response = await fetch(`${API}/api${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  check(response.ok, `${method} ${path}: ${response.status}`);
  return response.status === 204 ? null : response.json();
}
const connect = () => io(API, { transports: ['websocket'], forceNew: true });
const ask = (socket, ...event) => socket.timeout(10_000).emitWithAck(...event);

/** Resolves with the moment this screen appears on this phone. */
const sees = (socket, event, phase, index) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`No ${phase} ${index}`)),
      20_000,
    );
    const listen = (state) => {
      if (state.phase !== phase || (state.index ?? index) !== index) return;
      socket.off(event, listen);
      clearTimeout(timer);
      resolve({ at: performance.now(), state });
    };
    socket.on(event, listen);
  });

token = (await call('POST', '/auth/guest')).token;
const quiz = await call('POST', '/quizzes', {});
const questions = ['One', 'Two', 'Three'].map((text) => ({
  text,
  options: ['a', 'b', 'c', 'd'],
  right: 2,
  seconds: 20,
  explanation: '',
  imageId: null,
}));
await call('PUT', `/quizzes/${quiz.id}`, {
  version: 1,
  title: 'Load',
  questions,
});
const { code } = await call('POST', '/games', { quizId: quiz.id });
const { hostKey } = await call('GET', `/games/${code}/host`);
const host = connect();
await ask(host, 'host:open', { code, key: hostKey });

const joinTimes = [];
const players = await Promise.all(
  Array.from({ length: COUNT }, async (_, i) => {
    const socket = connect();
    const start = performance.now();
    const name = `Player ${i}`;
    const result = await ask(socket, 'player:join', { code, name });
    check(result.ok, `Join: ${result.error}`);
    joinTimes.push(performance.now() - start);
    return { socket, key: result.key, points: 0 };
  }),
);
report('Join, everyone at the same moment', joinTimes);

const questionTimes = [];
const answerTimes = [];
const revealTimes = [];
let from = { phase: 'lobby', index: 0 };
for (let index = 0; index < questions.length; index++) {
  const opened = players.map(({ socket }) =>
    sees(socket, 'player:state', 'question', index),
  );
  const start = performance.now();
  host.emit('host:next', from, () => undefined);
  for (const { at } of await Promise.all(opened))
    questionTimes.push(at - start);

  const revealed = [];
  let lastAnswer = 0;
  await Promise.all(
    players.map(async (player, i) => {
      // Most people answer within the same couple of seconds.
      await pause(Math.random() * 2_000);
      if (i % 10 === index) {
        // Every tenth phone loses the network and comes back.
        player.socket.disconnect();
        await pause(300);
        player.socket = connect();
        const { key } = player;
        const back = await ask(player.socket, 'player:resume', { code, key });
        check(back.ok, 'A player could not return');
      }
      revealed.push(sees(player.socket, 'player:state', 'reveal', index));
      const option = Math.floor(Math.random() * 4);
      const stake = STAKES[Math.floor(Math.random() * 3)];
      player.points += POINTS[stake][Number(option === 2)];
      const sent = performance.now();
      const answer = { index, option, stake };
      const result = await ask(player.socket, 'player:answer', answer);
      check(result.ok, 'An answer was lost');
      answerTimes.push(performance.now() - sent);
      lastAnswer = Math.max(lastAnswer, sent);
    }),
  );
  for (const { at } of await Promise.all(revealed))
    revealTimes.push(at - lastAnswer);
  from = { phase: 'reveal', index };
}
report('A question reaches every phone', questionTimes);
report('An answer is accepted', answerTimes);
report('The result after the last answer', revealTimes);

const over = sees(host, 'host:state', 'finished', 0);
host.emit('host:next', from, () => undefined);
const { standings } = (await over).state;
const expected = new Map(
  players.map(({ points }, i) => [`Player ${i}`, points]),
);
check(
  standings.length === COUNT &&
    standings.every(({ name, points }) => expected.get(name) === points),
  'The final table is wrong',
);
console.log(`The final table is right for all ${COUNT} players.`);

await ask(host, 'host:close');
await call('DELETE', `/quizzes/${quiz.id}`);
[host, ...players.map(({ socket }) => socket)].forEach((s) => s.disconnect());
process.exit(0);
