export async function onRequest(context) {
  const url = new URL(context.request.url);
  const type = url.searchParams.get('type') || 'scoreboard';
  const teamId = url.searchParams.get('teamId');

  let targetUrl = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard';
  if (type === 'roster' && teamId) {
    targetUrl = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${encodeURIComponent(teamId)}/roster`;
  }

  try {
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; MarvenpicksProxy/1.0)',
        'Accept': 'application/json'
      }
    });
    const body = await response.text();
    return new Response(body, {
      status: response.status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=15'
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || 'Upstream ESPN error' }), {
      status: 502,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }
}
