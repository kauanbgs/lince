// The official account's notices: kept once, shown to everyone as messages
// from Lince (see lince.mjs) and written in the admin panel.
import { AccountError } from "./http.mjs";
import { ONLINE_MS } from "./activity.mjs";
import { LINCE_ID, linceView } from "./lince.mjs";
import { messageText, nudge } from "./messages.mjs";

const PAGE = 50;
/** Open apps woken per notice; the others see it when they next connect. */
const MAX_WOKEN = 500;
const YEAR = 365 * 24 * 60 * 60 * 1000;

const messageView = (row) => ({
  id: row.publish_at,
  senderId: LINCE_ID,
  body: row.body,
  createdAt: row.publish_at,
});
// A player sees what came out since they created the account, for everyone or
// for them alone.
const VISIBLE =
  "publish_at <= ?1 AND publish_at >= ?2 AND (user_id IS NULL OR user_id = ?3)";

/** The Lince conversation in the list, or null before the first notice. */
export async function linceConversation(db, user, now) {
  const row = await db
    .prepare(
      `SELECT publish_at, body,
        (SELECT COUNT(*) FROM notices WHERE ${VISIBLE} AND publish_at > ?4) AS unread
      FROM notices WHERE ${VISIBLE} ORDER BY publish_at DESC LIMIT 1`,
    )
    .bind(now, user.created_at, user.id, user.notices_read)
    .first();
  return (
    row && {
      peer: linceView(),
      canSend: false,
      unread: Math.min(row.unread, 500),
      last: messageView(row),
    }
  );
}
export async function linceThread(db, user, before, now) {
  const { results } = await db
    .prepare(
      `SELECT publish_at, body FROM notices WHERE ${VISIBLE} AND publish_at < ?4
      ORDER BY publish_at DESC LIMIT ${PAGE + 1}`,
    )
    .bind(now, user.created_at, user.id, before ?? Number.MAX_SAFE_INTEGER)
    .all();
  return {
    peer: linceView(),
    canSend: false,
    messages: results.slice(0, PAGE).reverse().map(messageView),
    more: results.length > PAGE,
  };
}
/** Marks notices as read; true when something changed. */
export async function readNotices(db, user, lastId, now) {
  // Never past the newest notice they can see.
  const newest = `(SELECT MAX(publish_at) FROM notices WHERE ${VISIBLE})`;
  const result = await db
    .prepare(
      `UPDATE users SET notices_read = MIN(?4, ${newest})
      WHERE id = ?3 AND notices_read < MIN(?4, ${newest})`,
    )
    .bind(now, user.created_at, user.id, lastId)
    .run();
  return result.meta.changes > 0;
}

/** Tells the open apps, or just one player's, to fetch the Lince
 * conversation again. */
async function wake(env, db, now, only = null) {
  if (only) return nudge(env, [only], () => LINCE_ID);
  const { results } = await db
    .prepare(
      "SELECT DISTINCT user_id FROM sessions WHERE last_seen_at > ? LIMIT ?",
    )
    .bind(now - ONLINE_MS, MAX_WOKEN)
    .all();
  await nudge(
    env,
    results.map((row) => row.user_id),
    () => LINCE_ID,
  );
}
/** The cron, every minute: wakes the apps for notices whose time came. */
export async function announceDue(env, db, now = Date.now()) {
  const { results } = await db
    .prepare(
      "UPDATE notices SET announced_at = ?1 WHERE announced_at IS NULL AND publish_at <= ?1 RETURNING user_id",
    )
    .bind(now)
    .all();
  const ids = results.map((row) => row.user_id);
  // Waking everyone already reaches the players with one of their own.
  for (const id of ids.includes(null) ? [null] : new Set(ids))
    await wake(env, db, now, id);
}

/** Every notice for the panel, newest first, with how many people read it. */
export async function listNotices(db, now) {
  const { results } = await db
    .prepare(
      `SELECT n.id, n.body, n.publish_at AS publishAt, n.edited_at AS editedAt,
        n.user_id AS userId, t.display_name AS name, t.friend_code AS code,
        (SELECT COUNT(*) FROM users u WHERE u.created_at <= n.publish_at AND (n.user_id IS NULL OR u.id = n.user_id)) AS audience,
        (SELECT COUNT(*) FROM users u WHERE u.created_at <= n.publish_at AND (n.user_id IS NULL OR u.id = n.user_id)
          AND u.notices_read >= n.publish_at) AS readers
      FROM notices n LEFT JOIN users t ON t.id = n.user_id ORDER BY n.publish_at DESC LIMIT 100`,
    )
    .all();
  return results.map(({ userId, name, code, ...row }) => ({
    ...row,
    published: row.publishAt <= now,
    // Null when it is for everyone.
    to: userId && { id: userId, displayName: name, friendCode: code },
  }));
}
/** When it comes out: now, or a later moment within a year. */
function moment(value, now) {
  if (value === null || value === undefined) return now;
  if (!Number.isSafeInteger(value) || value > now + YEAR)
    throw new AccountError(400, "Escolha uma data dentro de um ano.");
  if (value <= now)
    throw new AccountError(400, "Escolha um horário no futuro.");
  return value;
}
/** publish_at is unique: two notices for the same instant differ by 1 ms. */
async function spaced(at, write) {
  for (let tries = 0; ; tries++)
    try {
      return await write(at + tries);
    } catch (error) {
      if (tries === 50 || !String(error.message).includes("notices.publish_at"))
        throw error;
    }
}
export async function createNotice(
  env,
  db,
  { body, publishAt, userId = null },
  now,
) {
  const clean = messageText(body);
  // A wrong recipient must never turn into a notice for everyone.
  if (userId !== null) {
    const target =
      typeof userId === "string" &&
      (await db
        .prepare("SELECT suspended_at FROM users WHERE id = ?")
        .bind(userId)
        .first());
    if (!target) throw new AccountError(404, "Esta conta não existe mais.");
    if (target.suspended_at)
      throw new AccountError(
        409,
        "Esta conta está suspensa e não veria o aviso.",
      );
  }
  await spaced(moment(publishAt, now), (at) =>
    db
      .prepare(
        "INSERT INTO notices (body, publish_at, created_at, user_id) VALUES (?, ?, ?, ?)",
      )
      .bind(clean, at, now, userId)
      .run(),
  );
  await announceDue(env, db, Date.now());
}
/** A published notice keeps its time and only changes its text. */
export async function editNotice(env, db, id, { body, publishAt }, now) {
  const clean = messageText(body);
  const old = await db
    .prepare("SELECT publish_at, user_id FROM notices WHERE id = ?")
    .bind(id)
    .first();
  if (!old) throw new AccountError(404, "Este aviso não existe mais.");
  const published = old.publish_at <= now;
  if (published && publishAt !== undefined)
    throw new AccountError(409, "Este aviso já saiu. Só o texto pode mudar.");
  await spaced(
    publishAt === undefined ? old.publish_at : moment(publishAt, now),
    (at) =>
      db
        .prepare(
          "UPDATE notices SET body = ?, publish_at = ?, edited_at = ? WHERE id = ?",
        )
        .bind(clean, at, now, id)
        .run(),
  );
  if (published) await wake(env, db, now, old.user_id);
  else await announceDue(env, db, Date.now());
}
export async function deleteNotice(env, db, id, now) {
  const row = await db
    .prepare("DELETE FROM notices WHERE id = ? RETURNING publish_at, user_id")
    .bind(id)
    .first();
  if (!row) throw new AccountError(404, "Este aviso não existe mais.");
  if (row.publish_at <= now) await wake(env, db, now, row.user_id);
}
