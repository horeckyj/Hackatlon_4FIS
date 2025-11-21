import L from 'leaflet';
import { places } from './data.js';

// Initialize Map
const mapCenter = [50.0755, 14.4378];
const map = L.map('map').setView(mapCenter, 13); // Prague center

L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 16
}).addTo(map);



// State
let currentCategory = 'all';
let markers = [];

// DOM Elements
const placesList = document.getElementById('places-list');
const filterButtons = document.querySelectorAll('.filter-btn');
const searchInput = document.getElementById('search-input');
const filterWifi = document.getElementById('filter-wifi');
const filterQuiet = document.getElementById('filter-quiet');
const filterOutlets = document.getElementById('filter-outlets');
const filterGroup = document.getElementById('filter-group');
const distanceRange = document.getElementById('distance-range');
const distanceValue = document.getElementById('distance-value');

// Functions
function getCategoryIcon(category) {
    switch (category) {
        case 'cafe': return '<i class="fas fa-coffee"></i>';
        case 'library': return '<i class="fas fa-book"></i>';
        case 'coworking': return '<i class="fas fa-laptop"></i>';
        default: return '<i class="fas fa-map-marker-alt"></i>';
    }
}

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Radius of the earth in km
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const d = R * c; // Distance in km
    return d;
}

function deg2rad(deg) {
    return deg * (Math.PI / 180);
}

function renderPlaces(placesToRender) {
    placesList.innerHTML = '';

    // Clear existing markers
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];

    placesToRender.forEach(place => {
        // Add Marker
        const tagsHtml = place.tags.slice(0, 3).map(tag => `<span class="tag">${tag.replace('_', ' ')}</span>`).join('');

        const priceSymbols = '💰'.repeat(place.price_level);
        const noiseText = ['Ticho', 'Klid', 'Střední', 'Hluk'][place.noise_level] || 'Střední';

        const popupContent = `
            <div class="custom-popup">
                <img src="${place.photo}" alt="${place.name}" class="popup-image">
                <div class="popup-info">
                    <div class="category">${place.type}</div>
                    <h3>${place.name}</h3>
                    <div class="place-rating">★ ${place.study_score}</div>
                    <p style="font-size: 0.85rem; color: #ccc; margin: 4px 0;">${place.address}</p>
                    <div style="display: flex; justify-content: space-between; font-size: 0.8rem; color: #aaa; margin: 8px 0;">
                        <span>${priceSymbols}</span>
                        <span>🔊 ${noiseText}</span>
                    </div>
                    <p style="font-size: 0.85rem; color: #aaa;">🕒 ${place.opening_hours}</p>
                    <a href="${place.website}" target="_blank" class="popup-website-btn">
                        <i class="fas fa-globe"></i> Web
                    </a>
                    <div class="tags">${tagsHtml}</div>
                </div>
            </div>
        `;

        // Premium Marker (No Icon, just a sleek dot/pin)
        const customIcon = L.divIcon({
            className: 'premium-marker',
            html: '<div class="glow"></div>',
            iconSize: [20, 20],
            iconAnchor: [10, 10], // Center
            popupAnchor: [0, -15]
        });

        const marker = L.marker([place.lat, place.lon], { icon: customIcon })
            .addTo(map)
            .bindPopup(popupContent);

        // Marker Click Event - Highlight Card
        marker.on('click', () => {
            // Remove highlight from all cards
            document.querySelectorAll('.place-card').forEach(c => c.classList.remove('highlighted'));

            // Find and highlight target card
            const targetCard = document.querySelector(`.place-card[data-id="${place.id}"]`);
            if (targetCard) {
                targetCard.classList.add('highlighted');
                targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        });

        markers.push(marker);

        // Add List Item
        const card = document.createElement('div');
        card.className = 'place-card';
        card.dataset.id = place.id;
        card.innerHTML = `
            <img src="${place.photo}" alt="${place.name}" class="place-image">
            <div class="place-info">
                <div class="place-category">${place.type}</div>
                <h3 class="place-title">${place.name}</h3>
                <div class="place-rating">★ ${place.study_score}</div>
                <p>${place.description}</p>
                <div style="margin-top: 8px; font-size: 0.8rem; color: #aaa; display: grid; grid-template-columns: 1fr 1fr; gap: 4px;">
                    <span>📶 WiFi: ${place.wifi ? 'Ano' : 'Ne'}</span>
                    <span>🔌 Zásuvky: ${place.sockets}</span>
                    <span>🔊 Hluk: ${noiseText}</span>
                    <span>💰 Cena: ${priceSymbols}</span>
                </div>
                <a href="${place.website}" target="_blank" class="card-website-btn" onclick="event.stopPropagation()">
                    <i class="fas fa-external-link-alt"></i> Navštívit web
                </a>
            </div>
        `;

        // Click event to fly to location
        card.addEventListener('click', () => {
            map.flyTo([place.lat, place.lon], 16);
            marker.openPopup();

            // Also highlight this card
            document.querySelectorAll('.place-card').forEach(c => c.classList.remove('highlighted'));
            card.classList.add('highlighted');
        });

        placesList.appendChild(card);
    });
}

function filterPlaces() {
    const searchTerm = searchInput.value.toLowerCase();

    const filtered = places.filter(place => {
        const matchesCategory = currentCategory === 'all' || place.type === currentCategory;
        const matchesSearch = place.name.toLowerCase().includes(searchTerm) ||
            place.description.toLowerCase().includes(searchTerm);

        const matchesWifi = !filterWifi.checked || place.wifi;
        const matchesQuiet = !filterQuiet.checked || place.noise_level <= 2;
        const matchesOutlets = !filterOutlets.checked || place.sockets >= 1;
        const matchesGroup = !filterGroup.checked || place.tags.includes('group_friendly');

        const dist = calculateDistance(mapCenter[0], mapCenter[1], place.lat, place.lon);
        const matchesDistance = dist <= parseFloat(distanceRange.value);

        return matchesCategory && matchesSearch && matchesWifi && matchesQuiet && matchesOutlets && matchesGroup && matchesDistance;
    });

    renderPlaces(filtered);
}

// Event Listeners
filterButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
        // Update active state
        filterButtons.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');

        // Update filter
        currentCategory = e.target.dataset.category;
        filterPlaces();
    });
});

searchInput.addEventListener('input', filterPlaces);

// Advanced Filters Event Listeners
[filterWifi, filterQuiet, filterOutlets, filterGroup].forEach(filter => {
    filter.addEventListener('change', filterPlaces);
});

distanceRange.addEventListener('input', (e) => {
    distanceValue.textContent = `${e.target.value} km`;
    filterPlaces();
});

// Initial Render
// Initial Render
renderPlaces(places);

// Login Modal Logic
const modal = document.getElementById('login-modal');
const btnLogin = document.querySelector('.btn-primary'); // The "Přihlásit" button
const spanClose = document.querySelector('.close-modal');

if (btnLogin) {
    btnLogin.addEventListener('click', () => {
        modal.style.display = 'flex';
    });
}

if (spanClose) {
    spanClose.addEventListener('click', () => {
        modal.style.display = 'none';
    });
}

window.addEventListener('click', (event) => {
    if (event.target === modal) {
        modal.style.display = 'none';
    }
});
