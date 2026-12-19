export async function onRequest(context) {
  const url = new URL(context.request.url);
  const sport = url.searchParams.get("sport") || "basketball";
  const league = url.searchParams.get("league") || "nba";

  // Helper para maging YYYYMMDD format ang date
  const formatDate = (date) => {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, "0");
    const d = String(date.getUTCDate()).padStart(2, "0");
    return `${y}${m}${d}`;
  };

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);

  const todayStr = formatDate(today);
  const tomorrowStr = formatDate(tomorrow);

  const baseUrl = `https://site.api.espn.com/apis/site/v2/sports/${sport}/${league}/scoreboard`;

  try {
    // Sabay na kunin ang Today at Tomorrow
    const [resToday, resTomorrow] = await Promise.all([
      fetch(`${baseUrl}?dates=${todayStr}`),
      fetch(`${baseUrl}?dates=${tomorrowStr}`),
    ]);

    const dataToday = await resToday.json();
    const dataTomorrow = await resTomorrow.json();

    const eventsToday = dataToday.events || [];
    const eventsTomorrow = dataTomorrow.events || [];

    // Pagsamahin ang events at tanggalin ang duplicates gamit ang event.id
    const seen = new Set();
    const combinedEvents = [...eventsToday, ...eventsTomorrow].filter((ev) => {
      if (!ev || seen.has(ev.id)) return false;
      seen.add(ev.id);
      return true;
    });

    const merged = {
      ...dataToday,
      events: combinedEvents,
    };

    return new Response(JSON.stringify(merged), {
      headers: {
        "content-type": "application/json;charset=UTF-8",
        "access-control-allow-origin": "*",
        "cache-control": "public, max-age=60",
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
