import { getRatesPayload } from '../_lib/bullion.js';

export async function onRequestGet({ request }) {
  try {
    const url = new URL(request.url);
    const city = url.searchParams.get('city') || 'kolkata';
    const data = await getRatesPayload(city);
    return Response.json(data, {
      headers: {
        'Cache-Control': 'public, max-age=10',
      },
    });
  } catch (err) {
    return Response.json(
      { error: 'Failed to fetch live bullion rates', detail: err.message },
      { status: 502 }
    );
  }
}
