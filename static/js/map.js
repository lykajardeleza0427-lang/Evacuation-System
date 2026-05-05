let map, baseLayer, routeLine, currentMarker, geocoder, hazardZone;
let routeLayerGroup = L.layerGroup();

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

//BOUNDARY CHECK
function isWithinDavao(lat, lng) {
    return lat >= DAVAO_BOUNDS.latMin && lat <= DAVAO_BOUNDS.latMax && lng >= DAVAO_BOUNDS.lngMin && lng <= DAVAO_BOUNDS.lngMax;
}

function initMap() {
    map = L.map('map').setView([7.0731, 125.6128], 13);
    baseLayer = L.tileLayer(themes.streets, { maxZoom: 19 }).addTo(map);
    
    routeLayerGroup.addTo(map);

    document.getElementById('scenario-select').addEventListener('change', () => {
        updateHazards(); 
        if (currentMarker) handleMapClick(currentMarker.getLatLng());
    });

    const greenIcon = new L.Icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
        iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41]
    });

    evacuationCenters.forEach(center => {
        L.marker([center.lat, center.lng], { icon: greenIcon })
         .addTo(map)
         .bindPopup(`<b>${center.name}</b><br>Evacuation Center`);
    });

    geocoder = L.Control.geocoder({
        defaultMarkGeocode: false, 
        placeholder: "Search Davao address...",
        geocoder: L.Control.Geocoder.nominatim({ 
            geocodingQueryParams: { countrycodes: 'ph', viewbox: "125.3,7.5,125.8,6.9", bounded: 1 } 
        })
    }).on('markgeocode', function(e) {
        const latlng = e.geocode.center;
        if (!isWithinDavao(latlng.lat, latlng.lng)) return alert("Error: Please input an address within Davao City.");
        map.setView(latlng, 16);
        handleMapClick(latlng);
    }).addTo(map);

    document.getElementById('geocoder-container').appendChild(geocoder.getContainer());
    map.on('click', (e) => handleMapClick(e.latlng));
    setTimeout(() => { map.invalidateSize(); }, 400);
}

function changeTheme() { 
    const selectedTheme = document.getElementById('theme-select').value;
    baseLayer.setUrl(themes[selectedTheme]); 
}

function updateHazards() {
    const scenario = document.getElementById('scenario-select').value;
    if (hazardZone) map.removeLayer(hazardZone);
    
    const hData = { 
        "davao_river": [[7.067, 125.603], "Bankerohan"], 
        "matina_flash": [[7.061, 125.594], "Matina"], 
        "ma_a_landslide": [[7.085, 125.585], "Ma-a Road"] 
    };

    if (hData[scenario]) {
        hazardZone = L.circle(hData[scenario][0], { 
            color: 'red', 
            fillColor: '#f03', 
            fillOpacity: 0.4, 
            radius: 440,
            interactive: false, // Allows clicks to pass through to the map handler
            className: 'danger-zone-pulse' // New CSS class
        }).addTo(map).bindPopup(`<b>Zone:</b> ${hData[scenario][1]}`);
    }
}

async function handleMapClick(latlng) {
    if (!isWithinDavao(latlng.lat, latlng.lng)) {
        alert("📍 OUTSIDE SERVICE AREA\n\nPlease select a location within Davao City. The evacuation routing algorithm is currently optimized only for Davao City boundaries.");
        return; // Stop the execution immediately
    }

    const scenario = document.getElementById('scenario-select').value;
    
    // --- NEW DANGER ZONE CHECK ---
    const hData = { 
        "davao_river": {coord: [7.067, 125.603], name: "Davao River Overflow"}, 
        "matina_flash": {coord: [7.061, 125.594], name: "Matina Pangi Flash Flood"}, 
        "ma_a_landslide": {coord: [7.085, 125.585], name: "Ma-a Road Blockage"} 
    };

    if (scenario !== "none" && hData[scenario]) {
        const hazardCenter = L.latLng(hData[scenario].coord);
        const distanceToCenter = latlng.distanceTo(hazardCenter); // Returns distance in meters

        if (distanceToCenter <= 440) {
            alert(`⚠️ WARNING: YOU ARE INSIDE THE DANGER ZONE!\n\nLocation: ${hData[scenario].name}\n\nStatus: You are currently within the high-risk area. Please evacuate immediately outside the red circle to find a safe path to an evacuation site.`);
            
            // Clear previous UI states
            routeLayerGroup.clearLayers();
            document.getElementById('results-panel').style.display = 'none';
            if (currentMarker) currentMarker.setLatLng(latlng);
            else currentMarker = L.marker(latlng).addTo(map);
            
            return; // STOP execution here so no path is requested from backend
        }
    }

    const overlay = document.getElementById('loading-overlay');
    const resultsPanel = document.getElementById('results-panel');
    
    overlay.style.display = 'block';
    resultsPanel.style.display = 'none';
    routeLayerGroup.clearLayers();
    
    if (currentMarker) currentMarker.setLatLng(latlng);
    else currentMarker = L.marker(latlng).addTo(map);

    //const scenario = document.getElementById('scenario-select').value;
    
    try {
        // Fetch with a timeout signal if needed, but the backend nx.has_path fix should solve it
        const response = await fetch(`/route?lat=${latlng.lat}&lng=${latlng.lng}&scenario=${scenario}`);
        
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || "Server Error");
        }

        const data = await response.json();
        overlay.style.display = 'none';

        if (data.path) {
            const routeLine = L.polyline(data.path, {
                color: '#28a745',
                weight: 6,
                opacity: 0.9,
                smoothFactor: 1,
                lineJoin: 'round'
            }).addTo(routeLayerGroup);

            map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });

            resultsPanel.style.display = 'block';
            document.getElementById('target-center-name').innerText = data.target_name;
            document.getElementById('d-dist').innerText = data.distance + " km";
            document.getElementById('exec-time').innerText = data.execution_time;
            
            const etaMinutes = Math.round((data.distance / 20) * 60); 
            document.getElementById('d-eta').innerText = etaMinutes + " mins";
        }
    } catch (e) {
        overlay.style.display = 'none';
        alert(e.message);
        console.error(e);
    }
}

document.addEventListener('DOMContentLoaded', initMap);