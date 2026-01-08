const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const communityRoutes = require('./routes/community');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware global
app.use(cors());
app.use(express.json());

// 1. RUTAS DE LA API (Deben ir antes que los estáticos)
app.use('/api/auth', authRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

// 2. ARCHIVOS ESTÁTICOS
app.use('/diseños', express.static('diseños'));
app.use('/productos', express.static('productos'));
app.use(express.static('.')); // Sirve el index.html, CSS y JS frontal

app.get('/', (req, res) => {
    res.send('DanClothes API is running');
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});