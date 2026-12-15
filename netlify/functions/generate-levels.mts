// Pleading Sanity — calm level generator.
// POST /.netlify/functions/generate-levels
// Body: { gameId, currentLevel, playerSkillScore }
// Free core forever. Soft levels only. Falls back locally if GROQ_API_KEY missing.

import type { Config, Context } from "@netlify/functions";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function generateFallback(gameId: string, start: number) {
  const themes = ["cosmic night", "Midlands gold", "quiet forest", "ocean breath", "star field"];
  return Array.from({ length: 5 }, (_, i) => ({
    levelNumber: start + i + 1,
    name: `Soft ${themes[i % themes.length]}`,
    theme: themes[i % themes.length],
    targetScore: 80 + i * 10,
    speedMultiplier: Number((0.8 + i * 0.05).toFixed(2)),
    obstacles: 3 + i,
    specialMechanic: "gentle pulse",
    calmNote: "Take your time. No rush.",
  }));
}

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") {
    return json({ error: "POST only" }, 405);
  }

  let body: { gameId?: string; currentLevel?: number; playerSkillScore?: number } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const gameId = body.gameId || "calm";
  const currentLevel = Number(body.currentLevel) || 1;
  const playerSkillScore = Math.min(100, Math.max(0, Number(body.playerSkillScore) || 50));

  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return json({ levels: generateFallback(gameId, currentLevel), source: "local-fallback" });
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: `You are the calm level designer for Pleading Sanity (free mental health sanctuary).
Generate 5 progressive, solvable, non-addictive levels for a soft focus game.
No timers that punish, no FOMO, no paywalls. Themes: cosmic, night, forest, ocean, Midlands night.
Strict JSON: { "levels": [ { "levelNumber": number, "name": string, "theme": string, "targetScore": number, "speedMultiplier": number (0.6-1.2), "obstacles": number, "specialMechanic": string, "calmNote": string } ] }`,
          },
          {
            role: "user",
            content: `Game: ${gameId} | Next level starts at: ${currentLevel + 1} | Soft skill rating: ${playerSkillScore}/100`,
          },
        ],
      }),
    });

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) throw new Error("no content");

    const parsed = typeof content === "string" ? JSON.parse(content) : content;
    return json({ ...parsed, source: "groq" });
  } catch (e) {
    return json({
      levels: generateFallback(gameId, currentLevel),
      source: "fallback",
      note: "Local calm pack used",
    });
  }
};

export const config: Config = {
  path: ["/api/generate-levels", "/.netlify/functions/generate-levels"],
};
