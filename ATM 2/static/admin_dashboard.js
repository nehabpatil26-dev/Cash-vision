// ADMIN DASHBOARD - ATM Cash Prediction & Management

document.addEventListener("DOMContentLoaded", () => {

    // ✅ SAFE LAND AREA (Shirpur – avoids river)
    // ✅ REAL GPS LOCATIONS (MAP ONLY — ML NOT AFFECTED)
const REAL_ATM_COORDS = {
  "ATM_AXIS_01": [21.3446458672663, 74.88173539552066],
  "ATM_SBI_01":  [21.350841348238056, 74.87976128970438],
  "ATM_PNB_02":  [21.34576799517762, 74.88259995380294],
  "ATM_SPCL_01": [21.344954581139405, 74.88183524224524],
  "ATM_SPCL_02": [21.34456938026663, 74.88158239242756],
  "ATM_BOI_01":  [21.346723295613348, 74.88294091466334],
  "ATM_ICICI_01":[21.350979525717673, 74.8800265379289],
  "ATM_IDBI_01": [21.356796757282115, 74.88649899868606],
  "ATM_BOB_01":  [21.342887102376444, 74.88469655424511],
  "ATM_SBI_02":  [21.356517327259052, 74.88917019641077],
  "ATM_SBI_03":  [21.365198534864277, 74.88341358712579],
  "ATM_SBI_04":  [21.350921288216878, 74.87881715214006],
  "ATM_CANARA_01":[21.347820, 74.883210],
  "ATM_CBI_01":  [21.357045226854098, 74.88676098394471],
  "ATM_PNB_01":  [21.346215, 74.885230],
  "ATM_INDUS_01":[21.351980, 74.887410],
  "ATM_YES_01":  [21.352460, 74.881820],
  "ATM_UCO_01":  [21.34771114217722, 74.8805889382224],
  "ATM_SPCL_01": [21.34436606517226, 74.88199288758365],
  "ATM_MAHABANK_01":[21.345085555192423, 74.88203580292749],
  "ATM_BOB_02":  [21.356197230414733, 74.88679940609289],
  "ATM_ICICI_03": [21.348509400012503, 74.88177966836753], 
  "ATM_HDFC_01": [21.357258250025225, 74.88236524477924],
  "ATM_HDFC_02": [21.348158941577783, 74.88318450930986],
  "ATM_ICICI_02": [21.350324063797416, 74.88003289342807],
};


    // point-in-polygon check
    function isInsidePolygon(lat, lng, polygon) {
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i][0], yi = polygon[i][1];
            const xj = polygon[j][0], yj = polygon[j][1];

            const intersect =
                ((yi > lng) !== (yj > lng)) &&
                (lat < (xj - xi) * (lng - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    }

    // snap to center of Shirpur if outside
    function snapToShirpur(lat, lng) {
        return [21.350, 74.883]; // Shirpur city center
    }

    // 👇 existing code continues here

    /* ==========================
       MAP INITIALIZATION
    ========================== */
    (function ensureMap(){
        const mapEl = document.getElementById("adminMap");
        if (!mapEl || typeof L === "undefined") return;

        if (!window._adminMap) {
            window._adminMap = L.map("adminMap").setView([21.3482, 74.88], 13);
            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: "© OpenStreetMap"
            }).addTo(window._adminMap);
            window._adminMarkers = [];
        }
    })();

    /* ==========================
       TIME DISPLAY
    ========================== */
    const timeEl = document.getElementById("time");
    if (timeEl) timeEl.innerText = new Date().toLocaleString();


    /* ==========================
       CENTRAL STATUS LOGIC
    ========================== */
  function calculateStatus(atm) {
    const currentCash = Number(atm.current_cash ?? atm.cash ?? 0);
    const prediction  = Number(atm.prediction ?? atm.predicted ?? 0);

    const HIGH_ALERT_THRESHOLD = 50000;
    const LOW_CASH_THRESHOLD  = 350000;

    // 🔴 ALERT: Cash खूपच कमी आहे (Prediction irrelevant)
    if (currentCash <= HIGH_ALERT_THRESHOLD) {
        return "ALERT";
    }

    // 🟠 LOW: Cash कमी आहे किंवा Demand जास्त आहे
    if (
        currentCash < LOW_CASH_THRESHOLD ||
        (prediction > 0 && currentCash < prediction)
    ) {
        return "Low";
    }

    return "OK";
}
   function calculateRefillAmount(atm) {
    const currentCash = Number(atm.current_cash ?? atm.cash ?? 0);
    const prediction  = Number(atm.prediction ?? atm.predicted ?? 0);

    const SAFE_CASH_LEVEL = 400000;

    const target = Math.max(prediction, SAFE_CASH_LEVEL);
    const refill = target - currentCash;

    return refill > 0 ? refill : 0;
}
  /* ==========================
       RENDER ATM TABLE + KPI
    ========================== */
    function renderAtms(atmList) {

    /* ==========================
       KPI: TOTAL REFILL REQUIRED
    ========================== */
    const totalRefill = atmList.reduce(
        (sum, atm) => sum + calculateRefillAmount(atm),
        0
    );

    const refillEl = document.getElementById("totalRefill");
    if (refillEl) {
        refillEl.innerText = "₹" + totalRefill.toLocaleString();
    }

    /* ==========================
       KPI: TOTAL ATMS
    ========================== */
    const totalEl = document.getElementById("totalATMs");
    if (totalEl) totalEl.innerText = atmList.length;

    /* ==========================
       KPI: LOW + ALERT COUNT
    ========================== */
    const lowEl = document.getElementById("lowATMs");
    if (lowEl) {
        const lowCount = atmList.filter(atm => {
            const s = calculateStatus(atm);
            return s === "Low" || s === "ALERT";
        }).length;
        lowEl.innerText = lowCount;
    }

    /* ==========================
       KPI: TOTAL DEMAND
    ========================== */
    const demandEl = document.getElementById("totalDemand");
    if (demandEl) {
        const totalDemand = atmList.reduce(
            (sum, atm) => sum + (Number(atm.prediction) || 0),
            0
        );
        demandEl.innerText = "₹" + totalDemand.toLocaleString();
    }

    /* ==========================
       TABLE RENDER
    ========================== */
    const table = document.getElementById("atmTable");
    if (!table) return;

    // ✅ HEADER RESET (IMPORTANT)
    table.innerHTML = `
        <tr>
            <th>ATM ID</th>
            <th>Location</th>
            <th>Current Cash</th>
            <th>Prediction</th>
            <th>Refill Amount</th>
            <th>Status</th>
        </tr>
    `;

    atmList.forEach(atm => {

        const atmId = atm.atm_id ?? atm.id ?? "ATM";
        const location = atm.location || "-";
        const currentCash = Number(atm.current_cash ?? atm.cash ?? 0);
        const prediction = Number(atm.prediction ?? atm.predicted ?? 0);
        const refill = calculateRefillAmount(atm);

        const status = calculateStatus(atm);
        let statusClass = "ok";
        if (status === "ALERT") statusClass = "critical";
        else if (status === "Low") statusClass = "low";

        table.insertAdjacentHTML("beforeend", `
            <tr class="${statusClass}">
                <td>${atmId}</td>
                <td>${location}</td>
                <td>₹${currentCash.toLocaleString()}</td>
                <td>₹${prediction.toLocaleString()}</td>
                <td>${refill > 0 ? "₹" + refill.toLocaleString() : "—"}</td>
                <td><span class="badge ${statusClass}">${status}</span></td>
            </tr>
        `);
    });

    updateAdminMap(atmList);
}


    /* ==========================
   RECENT ALERTS
========================== */
function renderRecentAlerts(atmList) {
    
    const alertBox = document.getElementById("recentAlerts");
    if (!alertBox) return;

    alertBox.innerHTML = "";

   const alerts = atmList
    .map(atm => ({
        atm,
        status: calculateStatus(atm),
        cash: Number(atm.current_cash ?? atm.cash ?? 0)
    }))
    .filter(a => a.status === "ALERT" || a.status === "Low")
    .sort((a, b) => a.cash - b.cash); // lowest cash first


    if (alerts.length === 0) {
        alertBox.innerHTML = "<p>No active alerts 🎉</p>";
        return;
    }

    alerts.forEach(({ atm, status }) => {
        const icon = status === "ALERT" ? "🚨" : "⚠️";
           const refill = calculateRefillAmount(atm);

    const text = status === "ALERT"
        ? `Urgent: Refill ₹${refill.toLocaleString()}`
        : `Refill Required: ₹${refill.toLocaleString()}`;


        const atmId =
            atm.atm_id ??
            atm.id ??
            atm.atmId ??
            "ATM";

        alertBox.insertAdjacentHTML("beforeend", `
            <div class="alert-card ${status === "ALERT" ? "critical" : "low"}">
                <span class="alert-icon">${icon}</span>
                <div>
                    <div class="alert-title">${atmId}</div>
                    <div class="alert-text">${text}</div>
                </div>
            </div>
        `);
    });
}


    /* ==========================
       MAP UPDATE
    ========================== */
function updateAdminMap(atmList) {

    if (!window._adminMap) return;

    // clear old markers
    window._adminMarkers.forEach(m => window._adminMap.removeLayer(m));
    window._adminMarkers = [];

    const bounds = [];

    atmList.forEach(atm => {

        // 🔑 ATM ID
        const atmId = atm.atm_id ?? atm.id ?? atm.atmId ?? "ATM";

        // 📍 REAL GPS LOCATION (MAP ONLY)
        let lat, lng;
        if (REAL_ATM_COORDS[atmId]) {
            [lat, lng] = REAL_ATM_COORDS[atmId];
        } else {
            // fallback if ATM ID not mapped
            lat = 21.350;
            lng = 74.883;
        }

        // 💰 cash & status
        const currentCash = Number(atm.current_cash ?? atm.cash ?? 0);
        const prediction  = Number(atm.prediction ?? atm.predicted ?? 0);
        const status = calculateStatus(atm);

        // 🎨 marker color
        let markerColor = "green";
        if (status === "ALERT") markerColor = "red";
        else if (status === "Low") markerColor = "orange";
        else if (currentCash < 400000) markerColor = "green";

        // 🧭 icon
        const icon = L.icon({
            iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-${markerColor}.png`,
            shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34]
        });

        // 📌 CREATE MARKER (THIS IS THE IMPORTANT LINE)
        const marker = L.marker([lat, lng], { icon })
            .addTo(window._adminMap)
            .bindPopup(`
                <b>${atmId}</b><br>
                ${atm.location || ""}<br>
                Cash: ₹${currentCash.toLocaleString()}<br>
                Predicted: ₹${prediction.toLocaleString()}<br>
                Status: ${status}
            `);

        window._adminMarkers.push(marker);
        bounds.push([lat, lng]);
    });

    // zoom to fit all markers
    if (bounds.length) {
        window._adminMap.fitBounds(bounds, { padding: [20, 20] });
    }
}



    /* ==========================
       GRAPH (TIME SERIES)
    ========================== */
    function fetchAndRenderTimeSeries() {
        fetch('/api/atms_timeseries')
            .then(res => res.json())
            .then(payload => {
                const dates = payload.dates || [];
                const series = payload.aggregate?.series || [];

                if (!dates.length || !series.length) return;

                drawAggregateChart(dates, series);
            })
            .catch(err => console.warn("Graph load failed", err));
    }

   function drawAggregateChart(dates, series) {
    const canvas = document.getElementById("cashChart");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const todayIndex = Math.floor(dates.length / 2);

    const pastData = series.map((v, i) => i <= todayIndex ? v : null);
    const futureData = series.map((v, i) => i >= todayIndex ? v : null);

    if (window._cashChart) {
        window._cashChart.destroy();
    }

    window._cashChart = new Chart(ctx, {
        type: "line",
        data: {
            labels: dates,
            datasets: [
                {
                    label: "Past Cash Usage",
                    data: pastData,
                    borderColor: "#36a2eb",
                    backgroundColor: "rgba(54,162,235,0.15)",
                    fill: true,
                    tension: 0.4,
                    pointRadius: 4
                },
                {
                    label: "Predicted Cash Usage",
                    data: futureData,
                    borderColor: "#ff6384",
                    backgroundColor: "rgba(255,99,132,0.15)",
                    fill: true,
                    borderDash: [6, 4],
                    tension: 0.4,
                    pointRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "top"
                },
                tooltip: {
                    callbacks: {
                        label: function (ctx) {
                            return ctx.dataset.label + ": ₹" +
                                ctx.parsed.y.toLocaleString();
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: "Date"
                    }
                },
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: "Cash Amount (₹)"
                    },
                    ticks: {
                        callback: v => "₹" + v.toLocaleString()
                    }
                }
            }
        }
    });
}


    /* ==========================
       FETCH ATM DATA
    ========================== */
    function tryApis() {
        // Prefer model-enriched data; fall back to original APIs
        return fetch("/api/model/atms_with_predictions")
            .then(r => {
                if (!r.ok) throw new Error("model api failed");
                return r.json();
            })
            .catch(() => fetch("/api/atms").then(r => r.json()))
            .catch(() => fetch("/api/atms_public").then(r => r.json()));
    }

    tryApis()
    .then(data => {
        renderAtms(data);
        renderRecentAlerts(data);   // ✅ ADD THIS LINE
        fetchAndRenderTimeSeries();
    })

        .catch(() => {
            const sample = [{
                atm_id: "ATM_SAMPLE",
                location: "City Center",
                latitude: 21.349,
                longitude: 74.883,
                current_cash: 240000,
                prediction: 320000
            }];
            renderAtms(sample);
            renderRecentAlerts(sample);
            fetchAndRenderTimeSeries();
        });


    /* ==========================
       SEARCH FILTER
    ========================== */
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
        searchInput.addEventListener("keyup", function () {
            const value = this.value.toLowerCase();
            document.querySelectorAll("#atmTable tr").forEach((row, i) => {
                if (i === 0) return;
                row.style.display = row.innerText.toLowerCase().includes(value)
                    ? ""
                    : "none";
            });
        });
    }

});
