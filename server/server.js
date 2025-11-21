const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;
const USERS_FILE = path.join(__dirname, 'users.json');
const PLACES_FILE = path.join(__dirname, 'places.json');

app.use(cors());
app.use(bodyParser.json());

// Helper to read/write files
const readJSON = (file) => {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
        return {};
    }
};

const writeJSON = (file, data) => {
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
};

// Register Endpoint
app.post('/api/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ message: 'Email a heslo jsou povinné.' });
    }

    const data = readJSON(USERS_FILE);
    const users = data.users || [];

    if (users.find(u => u.email === email)) {
        return res.status(400).json({ message: 'Uživatel již existuje.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
        id: Date.now(),
        email,
        password: hashedPassword,
        favorites: []
    };

    users.push(newUser);
    writeJSON(USERS_FILE, { users });

    res.status(201).json({ message: 'Registrace úspěšná.', user: { email: newUser.email, favorites: [] } });
});

// Login Endpoint
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    const data = readJSON(USERS_FILE);
    const users = data.users || [];
    const user = users.find(u => u.email === email);

    if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: 'Neplatné přihlašovací údaje.' });
    }

    res.json({
        message: 'Přihlášení úspěšné.',
        token: 'fake-jwt-token-' + user.id,
        user: { email: user.email, favorites: user.favorites || [] }
    });
});

// Places Endpoints
app.get('/api/places', (req, res) => {
    const data = readJSON(PLACES_FILE);
    res.json(data.places || []);
});

app.post('/api/places', (req, res) => {
    const { name, lat, lon, type, description, wifi, sockets, noise_level, price_level } = req.body;
    // In a real app, verify token here!

    const data = readJSON(PLACES_FILE);
    const places = data.places || [];

    const newPlace = {
        id: 'custom-' + Date.now(),
        name, lat, lon, type, description,
        wifi, sockets, noise_level, price_level,
        tags: ['user_added'],
        study_score: 5.0,
        photo: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80', // Default image
        website: '#',
        opening_hours: 'Nonstop',
        address: 'Vlastní místo'
    };

    places.push(newPlace);
    writeJSON(PLACES_FILE, { places });

    res.status(201).json(newPlace);
});

// Favorites Endpoints
app.post('/api/favorites', (req, res) => {
    const { email, placeId } = req.body; // Passing email is insecure, use token in real app!

    const data = readJSON(USERS_FILE);
    const users = data.users || [];
    const userIndex = users.findIndex(u => u.email === email);

    if (userIndex === -1) return res.status(404).json({ message: 'User not found' });

    const user = users[userIndex];
    if (!user.favorites) user.favorites = [];

    if (user.favorites.includes(placeId)) {
        user.favorites = user.favorites.filter(id => id !== placeId);
    } else {
        user.favorites.push(placeId);
    }

    users[userIndex] = user;
    writeJSON(USERS_FILE, { users });

    res.json({ favorites: user.favorites });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
