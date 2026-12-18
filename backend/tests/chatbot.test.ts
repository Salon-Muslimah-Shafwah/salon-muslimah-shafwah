import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { askChatbot } from "../src/services/chatbot.js";
import { publicChatSchema } from "../src/lib/validation.js";

test("proxy mempertahankan sesi terpisah dan menawarkan reservasi tanpa action RAG", async (t) => {
  const previousUrl = process.env.CHATBOT_URL;
  const previousToken = process.env.CHATBOT_TOKEN;
  process.env.CHATBOT_URL = "https://chatbot.example.test";
  process.env.CHATBOT_TOKEN = "token-uji";
  t.after(() => {
    if (previousUrl === undefined) delete process.env.CHATBOT_URL;
    else process.env.CHATBOT_URL = previousUrl;
    if (previousToken === undefined) delete process.env.CHATBOT_TOKEN;
    else process.env.CHATBOT_TOKEN = previousToken;
  });
  const bodies: { message: string; session_id: string }[] = [];
  t.mock.method(globalThis, "fetch", async (_url: URL, options: RequestInit) => {
    bodies.push(JSON.parse(String(options.body)));
    return Response.json({ answer: "Silakan cek informasi salon.", action: null });
  });

  const sessionId = randomUUID();
  assert.equal(publicChatSchema.safeParse({ message: "Halo", sessionId }).success, true);
  assert.equal(
    publicChatSchema.safeParse({ message: "Halo", sessionId: "invalid" }).success,
    false,
  );
  for (const message of [
    "Saya mau reservasi potong rambut besok",
    "Bisa booking besok ga?",
    "Tolong buat janji",
  ]) {
    assert.equal((await askChatbot(message, "public", sessionId)).reservation, true);
  }
  assert.equal(
    (await askChatbot("Bagaimana cara membatalkan booking?", "public", sessionId)).reservation,
    false,
  );
  assert.equal((await askChatbot("Harga facial?", "staff", sessionId)).reservation, false);
  assert.ok(bodies.slice(0, 4).every((body) => body.session_id === `public:${sessionId}`));
  assert.equal(bodies.at(-1)?.session_id, `staff:${sessionId}`);
  await askChatbot("Halo");
  await askChatbot("Halo");
  assert.notEqual(bodies.at(-1)?.session_id, bodies.at(-2)?.session_id);
});
