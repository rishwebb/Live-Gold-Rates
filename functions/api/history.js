import { getHistoryPayload } from '../_lib/bullion.js';

export async function onRequestGet({ request }) {
  try {
    const url = new URL(request.url);
    const data = await getHistoryPayload({
      metal: url.searchParams.get('metal') || 'XAU',
      interval: url.searchParams.get('interval') || '1M',
      currency: url.searchParams.get('currency') || 'INR',
      unit: url.searchParams.get('unit') || '10g',
      market: url.searchParams.get('market') || 'india',
      city: url.searchParams.get('city') || 'kolkata',
    });
    return Response.json(data, {
      headers: {
        'Cache-Control': 'public, max-age=30',
      },
    });
  } catch (err) {
    const status = err.statusCode || 502;
    return Response.json(
      { error: 'Failed to fetch historical chart data', detail: err.message },
      { status }
    );
  }
}
