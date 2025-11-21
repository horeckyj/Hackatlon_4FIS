import L from 'leaflet';
import { places } from './data.js';

// Initialize Map
const map = L.map('map').setView([50.0755, 14.4378], 13); // Prague center

L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
}).addTo(map);

// Custom Icon
const customIcon = L.icon({
    iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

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
function renderPlaces(placesToRender) {
    placesList.innerHTML = '';

    // Clear existing markers
    markers.forEach(marker => map.removeLayer(marker));
    markers = [];

    placesToRender.forEach(place => {
        // Add Marker
        const popupContent = `
            <div class="custom-popup">
                <img src="${place.image}" alt="${place.name}" class="popup-image">
                <div class="popup-info">
                    <div class="category">${place.category}</div>
                    <h3>${place.name}</h3>
                    <div class="place-rating">★ ${place.rating}</div>
                </div>
            </div>
        `;

        const marker = L.marker([place.lat, place.lng], { icon: customIcon })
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
            <img src="${place.image}" alt="${place.name}" class="place-image">
            <div class="place-info">
                <div class="place-category">${place.category}</div>
                <h3 class="place-title">${place.name}</h3>
                <div class="place-rating">★ ${place.rating}</div>
                <p>${place.description}</p>
            </div>
        `;

        // Click event to fly to location
        card.addEventListener('click', () => {
            map.flyTo([place.lat, place.lng], 16);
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
        const matchesCategory = currentCategory === 'all' || place.category === currentCategory;
        const matchesSearch = place.name.toLowerCase().includes(searchTerm) ||
            place.description.toLowerCase().includes(searchTerm);

        const matchesWifi = !filterWifi.checked || place.wifi;
        const matchesQuiet = !filterQuiet.checked || place.quiet;
        const matchesOutlets = !filterOutlets.checked || place.outlets;
        const matchesGroup = !filterGroup.checked || place.group;
        const matchesDistance = place.distance <= parseFloat(distanceRange.value);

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
renderPlaces(places);
