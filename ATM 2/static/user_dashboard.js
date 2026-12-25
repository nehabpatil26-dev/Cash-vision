// USER DASHBOARD - ATM Locator with Map & Status

// Global variables for user location
let userLat = 21.3482;  // Default Shirpur center
let userLng = 74.88;    // Default Shirpur center
let renderAtms = () => {};
let updateMap = () => {};

const REAL_ATM_COORDS = {
    "ATM_AXIS_01": [21.3446458672663, 74.88173539552066],
    "ATM_SBI_01":  [21.350841348238056, 74.87976128970438],
    "ATM_PNB_02":  [21.34576799517762, 74.88259995380294],
    "ATM_SPCL_01": [21.34436606517226, 74.88199288758365],
    "ATM_SPCL_02": [21.34456938026663, 74.88158239242756],
    "ATM_BOI_01":  [21.346723295613348, 74.88294091466334],
    "ATM_ICICI_01": [21.350979525717673, 74.8800265379289],
    "ATM_IDBI_01": [21.356796757282115, 74.88649899868606],
    "ATM_BOB_01":  [21.342887102376444, 74.88469655424511],
    "ATM_SBI_02":  [21.356517327259052, 74.88917019641077],
    "ATM_SBI_03":  [21.365198534864277, 74.88341358712579],
    "ATM_SBI_04":  [21.350921288216878, 74.87881715214006],
    "ATM_CANARA_01": [21.347820, 74.883210],
    "ATM_CBI_01":  [21.357045226854098, 74.88676098394471],
    "ATM_PNB_01":  [21.346215, 74.885230],
    "ATM_INDUS_01": [21.351980, 74.887410],
    "ATM_YES_01":  [21.352460, 74.881820],
    "ATM_UCO_01":  [21.34771114217722, 74.8805889382224],
    "ATM_MAHABANK_01": [21.345085555192423, 74.88203580292749],
    "ATM_BOB_02":  [21.356197230414733, 74.88679940609289],
    "ATM_ICICI_03": [21.348509400012503, 74.88177966836753],
    "ATM_HDFC_01": [21.357258250025225, 74.88236524477924],
    "ATM_HDFC_02": [21.348158941577783, 74.88318450930986],
    "ATM_ICICI_02": [21.350324063797416, 74.88003289342807]
};

const FALLBACK_COORD = [21.350, 74.883];

function resolveCoords(atm) {
    const atmId = atm.atm_id ?? atm.id ?? atm.ATM_ID ?? atm.atmId;
    if (atmId && REAL_ATM_COORDS[atmId]) {
        return REAL_ATM_COORDS[atmId];
    }
    // Keep user map aligned with admin map fallback behavior.
    return FALLBACK_COORD;
}

// Helper function to determine if ATM has low cash
function isATMLowCash(atm, dynamicThreshold = null) {
    const cash = Number(atm.current_cash ?? atm.cash ?? 0);
    const pred = Number(atm.prediction ?? atm.predicted ?? 0);
    const rawStatus = String(atm.status || '').toLowerCase();
    
    if (rawStatus.includes('low') || rawStatus === 'low' || rawStatus === 'l' || rawStatus === 'alert') return true;
    if (pred > 0) return cash < pred;
    if (dynamicThreshold !== null) return cash < dynamicThreshold;
    return cash < 100000;
}

function determineStatus(atm) {
    const currentCash = Number(atm.current_cash ?? atm.cash ?? 0);
    const prediction = Number(atm.prediction ?? atm.predicted ?? 0);

    const HIGH_ALERT_THRESHOLD = 50000;
    const LOW_CASH_THRESHOLD = 350000;

    if (currentCash <= HIGH_ALERT_THRESHOLD) return 'ALERT';
    if (currentCash < LOW_CASH_THRESHOLD || (prediction > 0 && currentCash < prediction)) return 'Low';
    return 'OK';
}

let window_dynamicThreshold = null;

function applyUserLocation(lat, lng) {
    if (!isFinite(lat) || !isFinite(lng)) return;
    userLat = lat;
    userLng = lng;
    if (window._currentAtmList && window._currentAtmList.length > 0) {
        renderAtms(window._currentAtmList);
        updateMap(window._currentAtmList, window_dynamicThreshold);
    }
}

async function requestUserLocation() {
    const geoOpts = { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 };

    // Try browser geolocation first
    if (navigator.geolocation) {
        try {
            const pos = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, geoOpts);
            });
            applyUserLocation(pos.coords.latitude, pos.coords.longitude);
            return;
        } catch (err) {
            console.warn("Geolocation failed, falling back to IP lookup", err?.message || err);
        }
    }

    // Fallback: IP-based coarse location
    try {
        const resp = await fetch("https://ipapi.co/json/");
        if (resp.ok) {
            const data = await resp.json();
            if (data && data.latitude && data.longitude) {
                applyUserLocation(Number(data.latitude), Number(data.longitude));
                return;
            }
        }
    } catch (err) {
        console.warn("IP location lookup failed", err);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    requestUserLocation();

    // Render ATM list for user dashboard
    renderAtms = function(atmList) {
        window._currentAtmList = atmList;

      const table = document.getElementById("atmTable");

if (table) {

table.innerHTML = `
<tr>
<th>ATM ID</th>
<th>Location</th>
<th>Distance</th>
<th>Status</th>
</tr>`;

atmList.forEach(atm => {

const idValue = atm.atm_id || atm.id || "Unknown";
const location = atm.location || "";

let distanceText = '—';
const dkm = (isFinite(Number(atm._dkm)) && atm._dkm !== Infinity) ? atm._dkm : null;

if (dkm !== null){
distanceText = dkm >= 1 ? dkm.toFixed(2) + ' km' : (dkm*1000).toFixed(0) + ' m';
}

const statusLabel = determineStatus(atm);
const statusClass = (statusLabel === 'ALERT' || statusLabel === 'Low') ? 'low' : 'ok';

table.insertAdjacentHTML("beforeend", `
<tr>
<td>${idValue}</td>
<td>${location}</td>
<td>${distanceText}</td>
<td><span class="badge ${statusClass}">${statusLabel}</span></td>
</tr>
`);

});

}

        // Haversine distance calculation
        function haversine(lat1, lon1, lat2, lon2){
            const toRad = v => v * Math.PI / 180;
            const R = 6371; // km
            const dLat = toRad(lat2 - lat1);
            const dLon = toRad(lon2 - lon1);
            const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
            return R * c;
        }

        // Calculate distances and sort
        atmList.forEach(a => {
            const [lat, lng] = resolveCoords(a);
            const latN = Number(lat);
            const lonN = Number(lng);
            if (isFinite(latN) && isFinite(lonN)){
                a._dkm = haversine(userLat, userLng, latN, lonN);
            } else {
                a._dkm = Infinity;
            }
        });
        atmList.sort((x,y) => (x._dkm || Infinity) - (y._dkm || Infinity));

        // Dynamic cash threshold (bottom 30%)
        const cashVals = atmList.map(a => Number(a.current_cash ?? a.cash ?? 0)).filter(v => isFinite(v) && v > 0).sort((a,b)=>a-b);
        let dynamicThreshold = null;
        if (cashVals.length > 0){
            const idx = Math.max(0, Math.floor(cashVals.length * 0.3) - 1);
            dynamicThreshold = cashVals[Math.max(0, idx)];
        }
        window_dynamicThreshold = dynamicThreshold;

        function formatDistance(dkm){
            if (dkm === null || dkm === undefined || !isFinite(dkm)) return '—';
            return dkm >= 1 ? dkm.toFixed(1) + ' km' : (dkm*1000).toFixed(0) + ' m';
        }

        // Update nearest ATM card
        const nearestEl = document.getElementById('nearestATM');
        const nearestNameEl = document.getElementById('nearestATMName');
        const nearestDistanceEl = document.getElementById('nearestATMDistance');
        const cashStatusEl = document.getElementById('cashStatus');
        if (Array.isArray(atmList) && atmList.length > 0){
            const first = atmList[0];
            const name = (first.atm_id ?? first.id ?? first.location ?? 'ATM');
            const distText = formatDistance(first._dkm);
            if (nearestEl) nearestEl.innerText = name;
            if (nearestNameEl) nearestNameEl.innerText = name;
            if (nearestDistanceEl) nearestDistanceEl.innerText = distText ? `· ${distText}` : '';
            if (cashStatusEl) cashStatusEl.innerText = determineStatus(first);
        }

        // Right-side summary list (top 4)
        const summaryEl = document.getElementById('atmListSummary');
        if (summaryEl){
            summaryEl.innerHTML = '';
            atmList.forEach(atm => {
                const statusLabel = determineStatus(atm);
                const statusClass = (statusLabel === 'ALERT' || statusLabel === 'Low') ? 'low' : 'ok';
                const distText = formatDistance(atm._dkm);
                const iconBg = statusClass === 'ok' ? '#e7f8ef' : '#fff3e5';
                const iconColor = statusClass === 'ok' ? '#1fa26f' : '#d9822b';
                summaryEl.insertAdjacentHTML('beforeend', `
                    <div class="atm-item">
                        <div class="icon" style="background:${iconBg};color:${iconColor}">₹</div>
                        <div class="meta">
                            <div class="name">${atm.location || atm.atm_id || atm.id || 'ATM'}</div>
                            <div class="distance">${distText}</div>
                        </div>
                        <div class="status ${statusClass}">${statusLabel}</div>
                    </div>
                `);
            });
        }

        // Populate table (only if present in DOM)
        if (table) {
            atmList.forEach(atm => {
                const idValue = (atm.atm_id !== undefined && atm.atm_id !== null) ? atm.atm_id : (atm.id || atm.atmId || atm.location || 'Unknown');
                const location = atm.location || '';

                let distanceText = '—';
                const dkm = (isFinite(Number(atm._dkm)) && atm._dkm !== Infinity) ? atm._dkm : null;
                if (dkm !== null){
                    distanceText = dkm >= 1 ? dkm.toFixed(2) + ' km' : (dkm*1000).toFixed(0) + ' m';
                }

                const statusLabel = determineStatus(atm);
                const statusClass = (statusLabel === 'ALERT' || statusLabel === 'Low') ? 'low' : 'ok';

                table.insertAdjacentHTML("beforeend", `
                    <tr>
                        <td>${idValue}</td>
                        <td>${location}</td>
                        <td>${distanceText}</td>
                        <td><span class="badge ${statusClass}">${statusLabel}</span></td>
                    </tr>
                `);
            });
        }
    };

    // Update Leaflet map
    // Update Leaflet map
updateMap = function(atmList, dynamicThreshold = null){

const mapEl = document.getElementById('map');
if (!mapEl || typeof L === 'undefined') return;

// Create map once
if (!window._atmMap){

window._atmMap = L.map('map').setView([21.3482, 74.88], 13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
attribution:'© OpenStreetMap'
}).addTo(window._atmMap);

window._atmMarkers=[];

// Fix blank map
setTimeout(()=>{
window._atmMap.invalidateSize();
},500);

}

        // Remove old markers
        window._atmMarkers.forEach(m => window._atmMap.removeLayer(m));
        window._atmMarkers = [];

        function distanceKm(lat1, lon1, lat2, lon2){
            const R = 6371;
            const dLat = (lat2 - lat1) * Math.PI / 180;
            const dLon = (lon2 - lon1) * Math.PI / 180;
            const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLon/2)**2;
            return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)));
        }

        const atmCoords = [];

        // Add/update user location marker (same style family as admin map).
        if (window._youMarker){
            window._youMarker.setLatLng([userLat, userLng]);
        } else {
            const youIcon = L.icon({
                iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
                shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
                iconSize: [25, 41],
                iconAnchor: [12, 41],
                popupAnchor: [1, -34],
            });
            window._youMarker = L.marker([userLat, userLng], { icon: youIcon })
                .addTo(window._atmMap)
                .bindPopup('You are here');
        }

    atmList.forEach(atm => {
        const statusLabel = determineStatus(atm);
        let markerColor = 'green';
        if (statusLabel === 'ALERT') markerColor = 'red';
        else if (statusLabel === 'Low') markerColor = 'orange';

        const [lat, lng] = resolveCoords(atm);
        const atmId = atm.atm_id ?? atm.id ?? atm.ATM_ID ?? 'ATM';
        const currentCash = Number(atm.current_cash ?? atm.cash ?? 0);
        const prediction = Number(atm.prediction ?? atm.predicted ?? 0);

        if (!isFinite(lat) || !isFinite(lng)) return;

        const pinIcon = L.icon({
            iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${markerColor}.png`,
            shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34],
        });

        const marker = L.marker([lat, lng], { icon: pinIcon })
            .addTo(window._atmMap)
            .bindPopup(`
                <b>${atmId}</b><br>
                ${atm.location || ''}<br>
                Cash: ₹${currentCash.toLocaleString()}<br>
                Predicted: ₹${prediction.toLocaleString()}<br>
                Status: ${statusLabel}
            `);

        window._atmMarkers.push(marker);
        atmCoords.push([lat, lng]);
    });
        if (atmCoords.length > 0){
            const bounds = L.latLngBounds(atmCoords);
            window._atmMap.fitBounds(bounds, { padding: [20, 20] });
        } else {
            window._atmMap.setView([userLat, userLng], 13);
        }
        // Ensure map tiles render after container sizing
        setTimeout(() => { window._atmMap.invalidateSize(); }, 300);
    };

    // Initialize the map immediately so the container is visible even before API data arrives.
    updateMap([], window_dynamicThreshold);

    // Fetch ATM data with resilient fallback order.
    async function tryApis() {
        const endpoints = [
            '/api/model/atms_with_predictions',
            '/api/atms',
            '/api/atms_public'
        ];

        for (const endpoint of endpoints) {
            try {
                const res = await fetch(endpoint, { credentials: 'same-origin' });
                if (!res.ok) continue;

                const payload = await res.json();
                const rows = Array.isArray(payload)
                    ? payload
                    : (Array.isArray(payload?.data) ? payload.data : []);

                if (rows.length > 0) {
                    return rows;
                }
            } catch (err) {
                console.warn('ATM API failed:', endpoint, err);
            }
        }

        return [];
    }

    tryApis()
        .then(data => {
            const safeData = Array.isArray(data) ? data : [];
            if (safeData.length === 0) {
                console.warn('ATM APIs returned no rows; rendering map with user marker only.');
            } else {
                console.log('Loaded ATMs from API', safeData);
            }

            renderAtms(safeData);
            try{ 
                updateMap(safeData, window_dynamicThreshold);
                console.log('Map markers rendered:', (window._atmMarkers||[]).length);
            }catch(e){console.warn('updateMap failed', e)};

            if (safeData.length === 0) {
                const summaryEl = document.getElementById('atmListSummary');
                if (summaryEl) {
                    summaryEl.innerHTML = '<div class="notice">No ATM data available right now. Showing your location on map.</div>';
                }
            }
        })
        .catch(err => {
            console.error('Failed to load ATM data from API:', err);
            try {
                updateMap([], window_dynamicThreshold);
            } catch (e) {
                console.warn('Map initialization failed in fallback path', e);
            }
            const summaryEl = document.getElementById('atmListSummary');
            if (summaryEl) {
                summaryEl.innerHTML = '<div class="notice">No ATM data available right now. Showing your location on map.</div>';
            }
        });

    // Search functionality
    const searchInput = document.getElementById("searchATM");
    if (searchInput) {
        searchInput.addEventListener("keyup", function() {
            const value = this.value.toLowerCase();
            const rows = document.querySelectorAll("#atmTable tr");
            if (!rows.length) return;
            rows.forEach((row, i) => {
                if (i === 0) return;
                row.style.display = row.innerText.toLowerCase().includes(value) ? "" : "none";
            });
        });
    }
});
