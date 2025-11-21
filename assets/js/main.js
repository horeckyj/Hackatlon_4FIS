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
        // Check if favorite
        const user = JSON.parse(localStorage.getItem('user') || '{}');
        const isFavorite = user.favorites && user.favorites.includes(place.id);
        const heartClass = isFavorite ? 'active' : '';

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
            <button class="favorite-btn ${heartClass}" onclick="toggleFavorite('${place.id}', event)">
                <i class="fas fa-heart"></i>
            </button>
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
const loginBtn = document.querySelector('.user-actions .btn-primary');
const closeModal = document.querySelector('.close-modal');
const loginForm = document.querySelector('.login-form');
const signupLink = document.querySelector('.signup-link');
const modalTitle = document.querySelector('.modal-header h2');
const modalDesc = document.querySelector('.modal-header p');
const submitBtn = document.querySelector('.btn-login');

let isLoginMode = true;

if (loginBtn) {
    loginBtn.addEventListener('click', () => {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden'; // Prevent scrolling
    });
}

if (closeModal) {
    closeModal.addEventListener('click', () => {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    });
}

window.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
});

// Toggle Login/Register
const handleSignupToggle = (e) => {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    if (isLoginMode) {
        modalTitle.textContent = 'Vítejte zpět!';
        modalDesc.textContent = 'Přihlaste se a najděte ta nejlepší místa na učení.';
        submitBtn.textContent = 'Přihlásit se';
        document.querySelector('.modal-footer p').innerHTML = 'Nemáte účet? <a href="#" class="signup-link">Registrovat se</a>';
    } else {
        modalTitle.textContent = 'Vytvořit účet';
        modalDesc.textContent = 'Zaregistrujte se a objevujte studijní místa.';
        submitBtn.textContent = 'Registrovat se';
        document.querySelector('.modal-footer p').innerHTML = 'Máte již účet? <a href="#" class="signup-link">Přihlásit se</a>';
    }
    // Re-attach listener to the new signup link element
    const newSignupLink = document.querySelector('.signup-link');
    if (newSignupLink) {
        newSignupLink.addEventListener('click', handleSignupToggle);
    }
};

if (signupLink) {
    signupLink.addEventListener('click', handleSignupToggle);
}

// Handle Form Submission
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const endpoint = isLoginMode ? 'http://localhost:3000/api/login' : 'http://localhost:3000/api/register';

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();

            if (response.ok) {
                alert(data.message);
                if (isLoginMode) {
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('user', JSON.stringify(data.user));
                    modal.style.display = 'none';
                    document.body.style.overflow = 'auto';
                    updateUserUI(data.user);
                } else {
                    // Switch to login after register
                    signupLink.click();
                }
            } else {
                alert(data.message);
            }
        } catch (err) {
            console.error('Error:', err);
            alert('Chyba připojení k serveru.');
        }
    });
}

// Check if user is logged in
const checkLoginStatus = () => {
    const user = localStorage.getItem('user');
    if (user) {
        updateUserUI(JSON.parse(user));
    }
};

const updateUserUI = (user) => {
    const userActions = document.querySelector('.user-actions'); // Keep this to append mobile button
    const loginBtn = document.querySelector('.user-actions .btn-primary');
    const addPlaceBtn = document.getElementById('add-place-btn');

    // Ensure addPlaceBtn is visible if user is logged in
    if (addPlaceBtn) addPlaceBtn.style.display = 'inline-block';

    // Create and append mobile add place button if it doesn't exist
    let mobileBtn = document.getElementById('add-place-btn-mobile');
    if (!mobileBtn) {
        mobileBtn = document.createElement('button');
        mobileBtn.id = 'add-place-btn-mobile';
        mobileBtn.className = 'btn-secondary';
        mobileBtn.style.cssText = 'display: none; margin-right: 10px;';
        mobileBtn.innerHTML = '<i class="fas fa-plus"></i>';
        // Add event listener for mobile button if needed, or assume it's handled elsewhere
        // For now, just append it before the user profile/login button
        if (loginBtn) {
            userActions.insertBefore(mobileBtn, loginBtn);
        } else {
            // If loginBtn is already replaced, find the user-profile div
            const userProfileDiv = userActions.querySelector('.user-profile');
            if (userProfileDiv) {
                userActions.insertBefore(mobileBtn, userProfileDiv);
            } else {
                userActions.prepend(mobileBtn); // Fallback
            }
        }
    }
    // Mobile add place button logic
    if (window.innerWidth < 768 && mobileBtn) mobileBtn.style.display = 'inline-block';
    else if (mobileBtn) mobileBtn.style.display = 'none'; // Hide if not mobile or not logged in

    if (loginBtn) {
        const profileDiv = document.createElement('div');
        profileDiv.className = 'user-profile';
        profileDiv.style.cssText = 'display: flex; align-items: center; gap: 10px; cursor: pointer;';
        profileDiv.innerHTML = `
            <div style="width: 32px; height: 32px; background: var(--primary-color); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; color: #000;">
                ${user.email[0].toUpperCase()}
            </div>
            <span style="font-weight: 500;">${user.email.split('@')[0]}</span>
        `;

        profileDiv.addEventListener('click', () => {
            if (confirm('Odhlásit se?')) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.reload();
            }
        });

        loginBtn.replaceWith(profileDiv);
    }

    // Re-render places to show favorites
    renderPlaces(places);
};

// Add Place Logic
const addPlaceBtn = document.getElementById('add-place-btn');
const addPlaceModal = document.getElementById('add-place-modal');
const closeAddPlace = document.getElementById('close-add-place');
const addPlaceForm = document.getElementById('add-place-form');

if (addPlaceBtn) {
    addPlaceBtn.addEventListener('click', () => {
        addPlaceModal.style.display = 'block';
        // Default to map center if no location selected
        const center = map.getCenter();
        document.getElementById('place-lat').value = center.lat;
        document.getElementById('place-lon').value = center.lng;
    });
}

if (closeAddPlace) {
    closeAddPlace.addEventListener('click', () => {
        addPlaceModal.style.display = 'none';
    });
}

if (addPlaceForm) {
    addPlaceForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('place-name').value;
        const type = document.getElementById('place-type').value;
        const description = document.getElementById('place-desc').value;
        const wifi = document.getElementById('place-wifi').value === 'true';
        const sockets = document.getElementById('place-sockets').value;
        const lat = parseFloat(document.getElementById('place-lat').value);
        const lon = parseFloat(document.getElementById('place-lon').value);

        const newPlace = {
            name, type, description, wifi, sockets, lat, lon,
            noise_level: 1, price_level: 1 // Defaults
        };

        try {
            const response = await fetch('http://localhost:3000/api/places', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(newPlace)
            });

            if (response.ok) {
                const savedPlace = await response.json();
                places.push(savedPlace);
                renderPlaces(places);
                addPlaceModal.style.display = 'none';
                alert('Místo úspěšně přidáno!');
            } else {
                alert('Chyba při ukládání místa.');
            }
        } catch (err) {
            console.error(err);
            alert('Chyba připojení.');
        }
    });
}

// Fetch user added places
const fetchUserPlaces = async () => {
    try {
        const response = await fetch('http://localhost:3000/api/places');
        if (response.ok) {
            const userPlaces = await response.json();
            userPlaces.forEach(p => places.push(p));
            renderPlaces(places);
        }
    } catch (err) {
        console.error('Failed to fetch user places', err);
    }
};

fetchUserPlaces();
checkLoginStatus();

// Global function for favorites
window.toggleFavorite = async (placeId, event) => {
    event.stopPropagation();
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user) {
        alert('Pro přidání do oblíbených se musíte přihlásit.');
        return;
    }

    try {
        const response = await fetch('http://localhost:3000/api/favorites', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, placeId })
        });

        if (response.ok) {
            const data = await response.json();
            user.favorites = data.favorites;
            localStorage.setItem('user', JSON.stringify(user));

            // Update UI
            const btn = event.currentTarget;
            btn.classList.toggle('active');
        }
    } catch (err) {
        console.error(err);
    }
};

