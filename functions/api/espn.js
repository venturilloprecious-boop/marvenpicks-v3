export async function onRequest(context) {
  const url = new URL(context.request.url);
  const sport = url.searchParams.get("sport") || "basketball";
  const league = url.searchParams.get("league") || "nba";

  // Helper para maging YYYYMMDD format gamit ang Philippine Time (Asia/Manila, UTC+8)
  const formatPHDate = (date) => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const y = parts.find((p) => p.type === "year").value;
    const m = parts.find((p) => p.type === "month").value;
    const d = parts.find((p) => p.type === "day").value;
    return `${y}${m}${d}`;
  };

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const todayStr = formatPHDate(now);
  const tomorrowStr = formatPHDate(tomorrow);

  const baseUrl = `https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/scoreboard`;

  const fetchBoard = async (dateStr) => {
    const res = await fetch(`${baseUrl}?dates=${dateStr}`, {
      cf: { cacheTtl: 30, cacheEverything: true },
      headers: { "User-Agent": "MARVENPICKS-v3/1.0" },
    });
    if (!res.ok) return { events: [] };
    return res.json();
  };

  try {
    // Sabay na kunin ang Today at Tomorrow (Philippine Time)
    const [dataToday, dataTomorrow] = await Promise.all([
      fetchBoard(todayStr),
      fetchBoard(tomorrowStr),
    ]);

    const eventsToday = dataToday.events || [];
    const eventsTomorrow = dataTomorrow.events || [];

    // Pagsamahin ang events at tanggalin ang duplicates gamit ang event.id
    const seen = new Set();
    const combinedEvents = [...eventsToday, ...eventsTomorrow].filter((ev) => {
      if (!ev || !ev.id || seen.has(ev.id)) return false;
      seen.add(ev.id);
      return true;
    });

    const merged = {
      ...dataToday,
      events: combinedEvents,
      meta: {
        timezone: "Asia/Manila",
        dates: [todayStr, tomorrowStr],
        updatedAt: now.toISOString(),
      },
    };

    return new Response(JSON.stringify(merged), {
      headers: {
        "content-type": "application/json;charset=UTF-8",
        "access-control-allow-origin": "*",
        "cache-control": "public, max-age=30, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Failed to fetch ESPN data", details: err.message }),
      {
        status: 500,
        headers: {
          "content-type": "application/json;charset=UTF-8",
          "access-control-allow-origin": "*",
        },
      }
    );
  }
}
