let map, baseLayer, dLine, aLine, currentMarker, geocoder, hazardZone;

const themes = {
    dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    streets: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    satellite: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
};

const DAVAO_BOUNDS = { latMin: 6.9, latMax: 7.5, lngMin: 125.3, lngMax: 125.8 };

const evacuationCenters = [
    { name: "Mahayag Evacuation Center", lat: 7.2276, lng: 125.6243 },
    { name: "Los Amigos Evacuation Center", lat: 7.1391, lng: 125.4778 },
    { name: "Buhangin Barangay Gym", lat: 7.1094, lng: 125.6157 },
    { name: "Mandug Barangay Gym", lat: 7.1653, lng: 125.5764 },
    { name: "San Rafael Covered Court", lat: 7.0973, lng: 125.6373 },
    { name: "SIR Phase 2 Covered Court", lat: 7.0512, lng: 125.5947 },
    { name: "Bankerohan Gym", lat: 7.0700, lng: 125.5990 },
    { name: "Waan Barangay Gym", lat: 7.1291, lng: 125.5789 },
    { name: "Uyanguren Covered Court", lat: 7.0719, lng: 125.6222 },
    { name: "El Rio Barangay Gym", lat: 7.1018, lng: 125.6014 },
    { name: "Maa Central Elementary School", lat: 7.0895, lng: 125.5800 },
    { name: "Dumalag Elementary School", lat: 7.0362, lng: 125.5760 },
    { name: "Magallanes Elementary School", lat: 7.0639, lng: 125.6074 },
    { name: "Bolton Elementary School", lat: 7.0633, lng: 125.6079 },
    { name: "UM Matina Gym", lat: 7.0657, lng: 125.5953 },
    { name: "Lasang Barangay Hall", lat: 7.2706, lng: 125.6648 },
    { name: "Brokenshire College Gym", lat: 7.0736, lng: 125.5958 },
    { name: "Barangay Dominga Hall", lat: 7.2385, lng: 125.4832 }
];

const nodes_js = {
    "MAHAYAG_EVAC": [7.2276, 125.6243], "LOS_AMIGOS_EVAC": [7.1391, 125.4778],
    "BUHANGIN_GYM": [7.1094, 125.6157], "MANDUG_GYM": [7.1653, 125.5764],
    "SAN_RAFAEL_GYM": [7.0973, 125.6373], "SIR_PHASE2_GYM": [7.0512, 125.5947],
    "BANKEROHAN_GYM": [7.0700, 125.5990], "WAAN_GYM": [7.1291, 125.5789],
    "UYANGUREN_COURT": [7.0719, 125.6222], "EL_RIO_GYM": [7.1018, 125.6014],
    "MAA_ELEM": [7.0895, 125.5800], "DUMALAG_ELEM": [7.0362, 125.5760],
    "MAGALLANES_ELEM": [7.0639, 125.6074], "BOLTON_ELEM": [7.0633, 125.6079],
    "UM_MATINA_GYM": [7.0657, 125.5953], "LASANG_HALL": [7.2706, 125.6648],
    "BROKENSHIRE_GYM": [7.0736, 125.5958], "DOMINGA_HALL": [7.2385, 125.4832],
    "NORTH_BYPASS": [7.1015, 125.5780], "WEST_BYPASS": [7.0850, 125.5650],
    "SOUTH_BYPASS": [7.0500, 125.5750], "EAST_BYPASS": [7.0750, 125.6150],
    "CENTRAL_HUB": [7.0800, 125.5950]
};

function isWithinDavao(lat, lng) {
    return lat >= DAVAO_BOUNDS.latMin && lat <= DAVAO_BOUNDS.latMax && lng >= DAVAO_BOUNDS.lngMin && lng <= DAVAO_BOUNDS.lngMax;
}

function initMap() {
    map = L.map('map').setView([7.0731, 125.6128], 13);
    document.getElementById('scenario-select').addEventListener('change', () => {
        updateHazards();

        if (currentMarker) handleMapClick(currentMarker.getLatLng(), false);
    });

    baseLayer = L.tileLayer(themes.streets, { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);

    const greenIcon = new L.Icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
    });

    evacuationCenters.forEach(center => {
        L.marker([center.lat, center.lng], { icon: greenIcon }).addTo(map).bindPopup(`<b>${center.name}</b><br>Evacuation Center`);
    });

    geocoder = L.Control.geocoder({
        defaultMarkGeocode: false, placeholder: "Search Davao address...",
        geocoder: L.Control.Geocoder.nominatim({ geocodingQueryParams: { countrycodes: 'ph', viewbox: "125.3,7.5,125.8,6.9", bounded: 1 } })
    }).on('markgeocode', function(e) {
        const latlng = e.geocode.center;

        if (!isWithinDavao(latlng.lat, latlng.lng)) return alert("Error: Please input an address within Davao City.");
        document.querySelector('.leaflet-control-geocoder-form input').value = e.geocode.name;
        map.setView(latlng, 16);
        handleMapClick(latlng, false);
    }).addTo(map);

    document.getElementById('geocoder-container').appendChild(geocoder.getContainer());
    map.on('click', (e) => handleMapClick(e.latlng, true));
    setTimeout(() => { map.invalidateSize(); }, 400);
}

function changeTheme() { baseLayer.setUrl(themes[document.getElementById('theme-select').value]); }

function updateHazards() {
    const scenario = document.getElementById('scenario-select').value;

    if (hazardZone) map.removeLayer(hazardZone);
    const hData = { "davao_river": [[7.067, 125.603], "Bankerohan"], "matina_flash": [[7.061, 125.594], "Matina"], "ma_a_landslide": [[7.085, 125.585], "Ma-a Road"] };
    if (hData[scenario]) {
        hazardZone = L.circle(hData[scenario][0], { 
            color: 'red', 
            fillColor: '#f03', 
            fillOpacity: 0.4, 
            radius: 440 
        }).addTo(map).bindPopup(`<b>Zone:</b> ${hData[scenario][1]}`);
    }
}

async function handleMapClick(latlng, shouldUpdateSearchBar) {
    if (!isWithinDavao(latlng.lat, latlng.lng)) return alert("Location outside Davao boundaries.");
    if (currentMarker) currentMarker.setLatLng(latlng);

    else currentMarker = L.marker(latlng).addTo(map).bindPopup("Starting Point");

    currentMarker.openPopup();

    if (dLine) map.removeLayer(dLine);
    if (aLine) map.removeLayer(aLine);
    if (shouldUpdateSearchBar) {
        const rev = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latlng.lat}&lon=${latlng.lng}`);
        const revData = await rev.json();

        if (revData.display_name) document.querySelector('.leaflet-control-geocoder-form input').value = revData.display_name;
    }
    try {
        const scenario = document.getElementById('scenario-select').value;
        const response = await fetch(`/route?lat=${latlng.lat}&lng=${latlng.lng}&scenario=${scenario}`);

        if (!response.ok) { const err = await response.json(); alert(err.error); return; }

        const data = await response.json();
        const startPoint = `${latlng.lng},${latlng.lat}`;
        const waypointCoords = data.dijkstra.path.map(node => `${nodes_js[node][1]},${nodes_js[node][0]}`).join(';');
        const osrm = await fetch(`https://router.project-osrm.org/route/v1/driving/${startPoint};${waypointCoords}?overview=full&geometries=geojson`);
        const osrmData = await osrm.json();

       if (osrmData.routes.length > 0) {
            const route = osrmData.routes[0];
            const coords = route.geometry.coordinates.map(c => [c[1], c[0]]);

            dLine = L.polyline(coords, { color: '#28a745', weight: 6 }).addTo(map);
            aLine = L.polyline(coords, { color: '#ff8c00', weight: 6, dashArray: '5, 10' }).addTo(map);

            map.fitBounds(dLine.getBounds(), { padding: [50, 50] });

            document.getElementById('results-panel').style.display = 'block';
            document.getElementById('d-time').innerText = data.dijkstra.comp_time + "ms";
            document.getElementById('a-time').innerText = data.astar.comp_time + "ms";

            // --- DISTANCE AND ETA CALCULATION ---
            const distanceKm = (osrmData.routes[0].distance / 1000).toFixed(2) + " km";
            const eta = Math.round(osrmData.routes[0].duration / 60) + " mins";
            
            // Update the display for distance
            document.getElementById('d-dist').innerText = distanceKm;
            document.getElementById('a-dist').innerText = distanceKm;
            
            document.getElementById('d-eta').innerText = eta;
            document.getElementById('a-eta').innerText = eta;
        }
    } catch (e) { console.error("Routing error:", e); }
}

document.addEventListener('DOMContentLoaded', initMap);