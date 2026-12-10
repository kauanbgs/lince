// The RetroAchievements summary the app keeps on the account for the profile.
// Only what RetroAchievements already shows publicly is accepted: the player's
// name there, their score and per-game progress. Never a token or password.
import { AccountError, readJson } from "./http.mjs";
import { quota } from "./limits.mjs";

export const ACHIEVEMENT_GAMES = 12;
const RA_USERNAME = /^[A-Za-z0-9_]{2,32}$/;
const RA_ICON =
  /^https:\/\/media\.retroachievements\.org\/Images\/\d{1,12}\.png$/;

const count = (value, max) =>
  Number.isSafeInteger(value) && value >= 0 && value <= max;
const keys = (value, allowed) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).every((key) => allowed.includes(key));
const text = (value, max) =>
  typeof value === "string" &&
  value.trim().length > 0 &&
  [...value].length <= max &&
  !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value);

/** The summary as stored and shown, or an error for anything else. */
export function validSummary(body) {
  const invalid = () => new AccountError(400, "Resumo de conquistas inválido.");
  if (!keys(body, ["account", "games"])) throw invalid();
  const { account, games } = body;
  if (
    !keys(account, ["username", "score", "softcoreScore"]) ||
    !RA_USERNAME.test(account.username ?? "") ||
    !count(account.score, 10_000_000) ||
    !count(account.softcoreScore, 10_000_000) ||
    !Array.isArray(games) ||
    games.length > ACHIEVEMENT_GAMES
  )
    throw invalid();
  const seen = new Set();
  const clean = games.map((game) => {
    const fields = [
      "gameId",
      "title",
      "iconUrl",
      "total",
      "unlocked",
      "unlockedHardcore",
      "points",
      "earnedPoints",
    ];
    if (
      !keys(game, fields) ||
      !Number.isSafeInteger(game.gameId) ||
      game.gameId < 1 ||
      seen.has(game.gameId) ||
      !text(game.title, 120) ||
      !(game.iconUrl === "" || RA_ICON.test(game.iconUrl ?? "")) ||
      !count(game.total, 5000) ||
      !count(game.unlocked, game.total) ||
      !count(game.unlockedHardcore, game.unlocked) ||
      !count(game.points, 100_000) ||
      !count(game.earnedPoints, game.points)
    )
      throw invalid();
    seen.add(game.gameId);
    return Object.fromEntries(fields.map((key) => [key, game[key]]));
  });
  return {
    account: {
      username: account.username,
      score: account.score,
      softcoreScore: account.softcoreScore,
    },
    games: clean,
  };
}

/** PUT saves the app's summary; DELETE removes it (signed out of RetroAchievements). */
export async function achievementsRoute(request, env, { db, user, now }) {
  if (request.method === "DELETE") {
    await db
      .prepare("DELETE FROM achievement_profiles WHERE user_id=?")
      .bind(user.id)
      .run();
    return { status: 204 };
  }
  if (request.method !== "PUT") throw new AccountError(405, "Método inválido.");
  // Twelve games with long titles fit well within this.
  const summary = validSummary(await readJson(request, 12000));
  await quota(db, env.AUTH_PEPPER, "achievements-write", user.id, 120, now);
  await db
    .prepare(
      `INSERT INTO achievement_profiles(user_id,summary,updated_at) VALUES(?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET summary=excluded.summary,updated_at=excluded.updated_at`,
    )
    .bind(user.id, JSON.stringify(summary), now)
    .run();
  return { status: 204 };
}

/** What a profile shows, or null when there is nothing. */
export async function achievementsView(db, userId) {
  const row = await db
    .prepare(
      "SELECT summary,updated_at FROM achievement_profiles WHERE user_id=?",
    )
    .bind(userId)
    .first();
  if (!row) return null;
  try {
    return { ...JSON.parse(row.summary), updatedAt: row.updated_at };
  } catch {
    return null;
  }
}
