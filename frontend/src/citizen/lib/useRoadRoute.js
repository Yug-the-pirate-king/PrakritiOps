import { useEffect, useState } from 'react';

const roundedPoint = (point) => ({
  lat: Number(Number(point.lat).toFixed(3)),
  lng: Number(Number(point.lng).toFixed(3)),
});

function haversineMeters(a, b) {
  const R = 6371000;
  const phi1 = (a.lat * Math.PI) / 180;
  const phi2 = (b.lat * Math.PI) / 180;
  const dPhi = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lng - a.lng) * Math.PI) / 180;
  const val =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(val), Math.sqrt(1 - val));
}

export function useRoadRoute(selection) {
  const [route, setRoute] = useState({ status: 'idle', positions: [] });

  useEffect(() => {
    if (
      !selection?.origin ||
      !selection?.destination ||
      selection.origin.lat == null ||
      selection.origin.lng == null ||
      selection.destination.lat == null ||
      selection.destination.lng == null
    ) {
      setRoute({ status: 'idle', positions: [] });
      return undefined;
    }

    const origin = roundedPoint(selection.origin);
    const destination = roundedPoint(selection.destination);
    const directLine = [
      [origin.lat, origin.lng],
      [destination.lat, destination.lng],
    ];
    const straightMeters = haversineMeters(selection.origin, selection.destination);

    // If the neighbor is within ~200 m (or inside the same 3-decimal block),
    // skip car routing so OSRM U-turns don't inflate a short walk into kilometers.
    if (straightMeters <= 200) {
      setRoute({
        status: 'ready',
        id: selection.id,
        destinationLabel: selection.destinationLabel,
        origin,
        destination,
        positions: directLine,
        distance_m: Math.max(25, Math.round(straightMeters)),
        duration_s: Math.max(20, Math.round(straightMeters / 1.3)),
        steps: [
          {
            distance: Math.max(25, Math.round(straightMeters)),
            maneuver: { type: 'depart', instruction: 'Head directly toward your neighbor nearby' },
          },
        ],
      });
      return undefined;
    }

    const profile = selection.mode === 'foot' ? 'foot' : 'driving';
    const controller = new AbortController();
    const coordinates = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`;
    const endpoint =
      `https://router.project-osrm.org/route/v1/${profile}/${coordinates}` +
      '?overview=full&geometries=geojson&steps=true&alternatives=false';

    setRoute({
      status: 'loading',
      id: selection.id,
      destinationLabel: selection.destinationLabel,
      positions: directLine,
      origin,
      destination,
    });

    fetch(endpoint, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Route service returned ${response.status}`);
        return response.json();
      })
      .then((data) => {
        const result = data.routes?.[0];
        if (!result?.geometry?.coordinates?.length) throw new Error('No road route returned');

        // Guard against highway/flyover detours turning a short walk into 5–8 km.
        if (straightMeters < 1500 && result.distance > straightMeters * 4) {
          setRoute({
            status: 'ready',
            id: selection.id,
            destinationLabel: selection.destinationLabel,
            origin,
            destination,
            positions: directLine,
            distance_m: Math.round(straightMeters),
            duration_s: Math.round(straightMeters / 1.3),
            steps: [],
          });
          return;
        }

        setRoute({
          status: 'ready',
          id: selection.id,
          destinationLabel: selection.destinationLabel,
          origin,
          destination,
          positions: result.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
          distance_m: result.distance,
          duration_s: result.duration,
          steps: (result.legs?.[0]?.steps || []).filter((step) => step.distance > 1).slice(0, 5),
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setRoute({
            status: 'unavailable',
            id: selection.id,
            destinationLabel: selection.destinationLabel,
            origin,
            destination,
            positions: directLine,
            distance_m: Math.round(straightMeters),
            error: error?.message || 'Route service unavailable',
          });
        }
      });

    return () => controller.abort();
  }, [
    selection?.id,
    selection?.mode,
    selection?.origin?.lat,
    selection?.origin?.lng,
    selection?.destination?.lat,
    selection?.destination?.lng,
  ]);

  return route;
}
