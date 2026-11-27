export async function onRequestGet() {
  return Response.json({
    ok: true,
    service: 'aurum-bullion-pages',
    timestamp: new Date().toISOString(),
  });
}
