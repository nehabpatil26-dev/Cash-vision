// ATM DATA - Fetched from backend API

// Global variables for user location (used by both table and map)
let userLat = 21.3482;  // Default Shirpur center
let userLng = 74.88;    // Default Shirpur center

// Helper function to determine if ATM has low cash (shared by table and map)
function isATMLowCash(atm, dynamicThreshold = null) {
    const cash = Number(atm.current_cash ?? atm.cash ?? 0);
    const pred = Number(atm.prediction ?? atm.predicted ?? 0);
    const rawStatus = String(atm.status || '').toLowerCase();
    
    // honor explicit low indicators from data
    if (rawStatus.includes('low') || rawStatus === 'low' || rawStatus === 'l') return true;
    // if prediction exists, compare
    if (pred > 0) return cash < pred;
    // dynamic bottom-percentile threshold
    if (dynamicThreshold !== null) return cash < dynamicThreshold;
    // fallback absolute threshold
    return cash < 100000;
}

let window_dynamicThreshold = null; // Store dynamic threshold for map use

document.addEventListener("DOMContentLoaded", () => {

    // TIME (guarded)
    const timeEl = document.getElementById("time");
    if (timeEl) timeEl.innerText = new Date().toLocaleString();

    // Load user location from geolocation and re-render when ready
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(pos => {
            userLat = pos.coords.latitude;
            userLng = pos.coords.longitude;
            // Re-render table with actual user location
            if (window._currentAtmList && window._currentAtmList.length > 0) {
                renderAtms(window._currentAtmList);
                // Re-render map with updated user location and dynamic threshold
                updateMap(window._currentAtmList, window_dynamicThreshold);
            }
        });
    }

    // helper to render ATM list + KPIs + chart
    function renderAtms(atmList) {
        window._currentAtmList = atmList; // Store for re-rendering after geolocation updates
        // KPI (guarded)
        const totalEl = document.getElementById("totalATMs");
        if (totalEl) totalEl.innerText = atmList.length;
        const lowEl = document.getElementById("lowATMs");
        if (lowEl) lowEl.innerText = atmList.filter(a => (a.status || '').toString().toLowerCase().includes('low')).length;
        const demandEl = document.getElementById("totalDemand");
        if (demandEl) demandEl.innerText = "₹" + atmList.reduce((s,a)=>s+(Number(a.prediction)||0),0).toLocaleString();

        // TABLE: show ATM ID, Location, Distance (km) and Sufficient / Not Sufficient
        const table = document.getElementById("atmTable");
        table.innerHTML = `
            <tr>
                <th>ATM ID</th>
                <th>Location</th>
                <th>Distance</th>
                <th>Status</th>
            </tr>`;

        // helper: haversine distance (km)
        function haversine(lat1, lon1, lat2, lon2){
            const toRad = v => v * Math.PI / 180;
            const R = 6371; // km
            const dLat = toRad(lat2 - lat1);
            const dLon = toRad(lon2 - lon1);
            const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
            return R * c;
        }

        // Use user's actual geolocation for distance calculation (not map center)
        const refLat = userLat;
        const refLon = userLng;

        // precompute distances (km) and sort near -> far
        atmList.forEach(a => {
            const lat = (a.latitude ?? a.lat ?? a.Latitude ?? a.latitude);
            const lon = (a.longitude ?? a.lon ?? a.lng ?? a.Longitude ?? a.longitude);
            const latN = Number(lat);
            const lonN = Number(lon);
            if (isFinite(latN) && isFinite(lonN)){
                a._dkm = haversine(refLat, refLon, latN, lonN);
            } else {
                a._dkm = Infinity;
            }
        });
        atmList.sort((x,y) => (x._dkm || Infinity) - (y._dkm || Infinity));

        // compute dynamic cash threshold (bottom 30%) so some ATMs show as 'Not Sufficient'
        const cashVals = atmList.map(a => Number(a.current_cash ?? a.cash ?? 0)).filter(v => isFinite(v) && v > 0).sort((a,b)=>a-b);
        let dynamicThreshold = null;
        if (cashVals.length > 0){
            const idx = Math.max(0, Math.floor(cashVals.length * 0.3) - 1);
            dynamicThreshold = cashVals[Math.max(0, idx)];
        }
        window_dynamicThreshold = dynamicThreshold; // Store for map use

        function determineStatus(atm){
            const cash = Number(atm.current_cash ?? atm.cash ?? 0);
            const pred = Number(atm.prediction ?? atm.predicted ?? 0);
            const rawStatus = String(atm.status || '').toLowerCase();
            // honor explicit low indicators from data
            if (rawStatus.includes('low') || rawStatus === 'low' || rawStatus === 'l') return 'Low Cash';
            // if prediction exists, compare
            if (pred > 0) return cash >= pred ? 'Available Cash' : 'Low Cash';
            // dynamic bottom-percentile threshold
            if (dynamicThreshold !== null) return cash < dynamicThreshold ? 'Low Cash' : 'Available Cash';
            // fallback absolute threshold
            return cash >= 100000 ? 'Available Cash' : 'Low Cash';
        }

        // update nearest ATM card
        const nearestEl = document.getElementById('nearestATM');
        const cashStatusEl = document.getElementById('cashStatus');
        if (Array.isArray(atmList) && atmList.length > 0){
            const first = atmList[0];
            if (nearestEl) nearestEl.innerText = (first.atm_id ?? first.id ?? first.location ?? 'ATM');
            if (cashStatusEl) cashStatusEl.innerText = determineStatus(first);
        }

        atmList.forEach(atm => {
            const idValue = (atm.atm_id !== undefined && atm.atm_id !== null) ? atm.atm_id : (atm.id || atm.atmId || atm.location || 'Unknown');
            const location = atm.location || '';

            let distanceText = '—';
            const dkm = (isFinite(Number(atm._dkm)) && atm._dkm !== Infinity) ? atm._dkm : null;
            if (dkm !== null){
                distanceText = dkm >= 1 ? dkm.toFixed(2) + ' km' : (dkm*1000).toFixed(0) + ' m';
            }

            // determine sufficiency using dynamic rule
            const statusLabel = determineStatus(atm);
            const statusClass = statusLabel.toLowerCase().includes('low') ? 'low' : 'ok';

            table.insertAdjacentHTML("beforeend", `
                <tr>
                    <td>${idValue}</td>
                    <td>${location}</td>
                    <td>${distanceText}</td>
                    <td><span class="badge ${statusClass}">${statusLabel}</span></td>
                </tr>
            `);
        });

        // CHART (guarded)
        const cashChartEl = document.getElementById("cashChart");
        const ctx = cashChartEl ? cashChartEl.getContext("2d") : null;
        if (ctx && window._atmChart) {
            // update existing chart
            const idMap = atmList.map(a => (a.atm_id !== undefined && a.atm_id !== null) ? a.atm_id : (a.id || a.atmId || a.location || 'Unknown'));
            window._atmChart.data.labels = idMap;
            window._atmChart.data.datasets[0].data = atmList.map(a => Number(a.current_cash ?? a.cash ?? 0));
            window._atmChart.data.datasets[1].data = atmList.map(a => Number(a.prediction ?? a.predicted ?? 0));
            window._atmChart.update();
        } else if (ctx) {
            window._atmChart = new Chart(ctx, {
                type: "line",
                data: {
                    labels: atmList.map(a => (a.atm_id !== undefined && a.atm_id !== null) ? a.atm_id : (a.id || a.atmId || a.location || 'Unknown')),
                    datasets: [
                        { label: "Current Cash", data: atmList.map(a => Number(a.current_cash ?? a.cash ?? 0)), borderWidth: 3, tension: 0.4 },
                        { label: "Predicted Demand", data: atmList.map(a => Number(a.prediction ?? a.predicted ?? 0)), borderWidth: 3, tension: 0.4 }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: { y: { beginAtZero: true, ticks: { callback: v => "₹" + v.toLocaleString() } } }
                }
            });
        }
    }

    // Update / initialize Leaflet map with ATM markers when coordinates are available
    function updateMap(atmList, dynamicThreshold = null){

    const mapEl = document.getElementById('map');
    if (!mapEl || typeof L === 'undefined') return;

    // Init map once
    if (!window._atmMap){
        window._atmMap = L.map('map').setView([21.3482, 74.88], 13);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap'
        }).addTo(window._atmMap);
        window._atmMarkers = [];
    }

    // Remove old ATM markers
    window._atmMarkers.forEach(m => window._atmMap.removeLayer(m));
    window._atmMarkers = [];

    // Distance helper (km)
    function distanceKm(lat1, lon1, lat2, lon2){
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a =
            Math.sin(dLat/2)**2 +
            Math.cos(lat1*Math.PI/180) *
            Math.cos(lat2*Math.PI/180) *
            Math.sin(dLon/2)**2;
        return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
    }

    const atmCoords = [];

    // Add user location marker
    const blueIcon = L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
        iconSize: [25,41],
        iconAnchor: [12,41]
    });

    if (window._youMarker){
        window._youMarker.setLatLng([userLat, userLng]);
    } else {
        window._youMarker = L.marker([userLat, userLng], { icon: blueIcon })
            .addTo(window._atmMap)
            .bindPopup('You are here');
    }

    atmList.forEach(atm => {

        // Support all field name variants
        const lat = Number(atm.Latitude ?? atm.latitude ?? atm.lat);
        const lng = Number(atm.Longitude ?? atm.longitude ?? atm.lng ?? atm.lon);

        if (!isFinite(lat) || !isFinite(lng)) return;

        const dist = distanceKm(userLat, userLng, lat, lng);
        const isNearby = dist <= 2; // 2 km threshold

        // Use shared function to determine if low cash
        const hasLowCash = isATMLowCash(atm, dynamicThreshold);

        // Red for low cash (priority), green for nearby, else orange
        let markerColor = 'orange';
        if (hasLowCash) {
            markerColor = 'red';
        } else if (isNearby) {
            markerColor = 'green';
        }

        const icon = L.icon({
            iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${markerColor}.png`,
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
            iconSize: [25,41],
            iconAnchor: [12,41]
        });

        const marker = L.marker([lat, lng], { icon })
            .addTo(window._atmMap)
            .bindPopup(`
                <b>${atm.ATM_ID || atm.atm_id || atm.id}</b><br>
                ${atm.location || ''}<br>
                Distance: ${dist.toFixed(2)} km
            `);

        window._atmMarkers.push(marker);
        atmCoords.push([lat, lng]);
    });

    // Fit ONLY ATM bounds (not user location)
    if (atmCoords.length > 0){
        const bounds = L.latLngBounds(atmCoords);
        window._atmMap.fitBounds(bounds.pad(0.2));
    }
}

    // Attempt to fetch live data from backend API; fall back to embedded sample data
    // Try authenticated API first, then public API, then fall back to embedded sample
    function tryApis() {
        return fetch('/api/atms', { credentials: 'same-origin' })
            .then(res => {
                if (!res.ok) throw new Error('auth-api-failed');
                return res.json();
            })
            .catch(() => {
                // try public endpoint
                return fetch('/api/atms_public')
                    .then(r => { if (!r.ok) throw new Error('public-api-failed'); return r.json(); })
            })
    }

    tryApis()
        .then(data => {
            if (!Array.isArray(data) || data.length === 0) throw new Error('Empty data');
            console.log('Loaded ATMs from API', data);
            renderAtms(data);
            try{ updateMap(data, window_dynamicThreshold); }catch(e){console.warn('updateMap failed', e)};
        })
        .catch(err => {
            console.error('Failed to load ATM data from API:', err);
        });

    // SEARCH
    document.getElementById("searchATM").addEventListener("keyup", function() {
        const value = this.value.toLowerCase();
        document.querySelectorAll("#atmTable tr").forEach((row, i) => {
            if (i === 0) return;
            row.style.display = row.innerText.toLowerCase().includes(value) ? "" : "none";
        });
    });

});

