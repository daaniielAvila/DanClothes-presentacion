const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const db = require('../db');

router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await db.query('DELETE FROM Productos WHERE id = ?', [id]);
        if (result.affectedRows > 0) {
            res.json({ message: 'Producto eliminado' });
        } else {
            res.status(404).json({ message: 'Producto no encontrado' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al eliminar producto' });
    }
});

router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { name, description, price, category, stock } = req.body;
    try {
        const [result] = await db.query(
            'UPDATE Productos SET nombre = ?, descripcion = ?, precio = ?, categoria = ?, cantidad_stock = ? WHERE id = ?',
            [name, description, price, category, stock, id]
        );
        if (result.affectedRows > 0) {
            res.json({ message: 'Producto actualizado' });
        } else {
            res.status(404).json({ message: 'Producto no encontrado' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al actualizar producto' });
    }
});

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '../productos'));
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '-'));
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const filetypes = /jpeg|jpg|png|webp/;
        const list = filetypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = filetypes.test(file.mimetype);
        if (mimetype && list) {
            return cb(null, true);
        } else {
            cb('Error: Only images are allowed!');
        }
    }
});

router.get('/', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM Productos ORDER BY creado_en DESC');

        const products = rows.map(row => ({
            id: row.id,
            name: row.nombre,
            description: row.descripcion,
            price: parseFloat(row.precio),
            category: row.categoria,
            image: row.imagen_url,
            stock: row.cantidad_stock
        }));

        res.json(products);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al obtener productos' });
    }
});

router.post('/', upload.single('image'), async (req, res) => {
    try {
        const { name, description, price, category, stock } = req.body;
        const file = req.file;

        if (!name || !price || !category || !file) {
            return res.status(400).json({ message: 'Faltan campos obligatorios' });
        }

        const imageUrl = '/productos/' + file.filename;

        const [result] = await db.query(
            'INSERT INTO Productos (nombre, descripcion, precio, categoria, imagen_url, cantidad_stock) VALUES (?, ?, ?, ?, ?, ?)',
            [name, description, price, category, imageUrl, stock || 0]
        );

        res.status(201).json({
            message: 'Producto creado exitosamente',
            product: {
                id: result.insertId,
                name,
                description,
                price,
                category,
                image: imageUrl,
                stock
            }
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al crear producto' });
    }
});

module.exports = router;
